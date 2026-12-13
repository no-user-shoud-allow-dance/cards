import { makeDayKey, nowEpochMs, type DayKey } from "#lib/core/primitives";
import {
    createStatsRepository,
    normalizeDailyStats,
    type DailyStat,
    type StatsRepository,
} from "#lib/repositories/statsRepository";

/**
 * Device-local learning history (kk-stats): one aggregate per active
 * day — correct, wrong and study time. The store layer records exactly
 * the local study write paths (learningStore.answer + addStudyTime);
 * sync-imported or merged progress never heats the history — the
 * heatmap is this device's studying. Thin store mirroring the stats
 * repository; persisted writes run through a serialized queue that
 * coalesces per action batch (the timeQueue pattern), so an answer
 * burst flushes one put instead of one write per answer.
 */
class StatsStore {
    /** Daily aggregates, ascending by day; empty until init(). */
    days = $state<DailyStat[]>([]);
    #repo: StatsRepository | null = null;
    #ready: Promise<void> | null = null;
    #writeQueue: Promise<void> = Promise.resolve();
    #dirty = false;

    async init(): Promise<void> {
        this.#ready ??= this.#load();
        return this.#ready;
    }

    async #load(): Promise<void> {
        this.#repo = await createStatsRepository();
        // Events recorded before init (an answer can land before any
        // route initialized the store) merge with the persisted record
        // instead of being replaced by it — normalize sums same-day
        // entries, so nothing is lost.
        const persisted = await this.#repo.get();
        this.days = normalizeDailyStats([...persisted, ...this.days]);
    }

    /**
     * Records one local learning event into today's bucket (creating
     * it) and queues a coalesced put. `ms` is the flushed study-time
     * stretch of a "time" event; non-positive stretches are ignored.
     */
    record(kind: "correct" | "wrong" | "time", ms?: number): void {
        this.days = upsertToday(this.days, makeDayKey(nowEpochMs()), kind, ms);
        this.#dirty = true;
        this.#writeQueue = this.#writeQueue.then(() => this.#flush());
    }

    /**
     * One write per action batch: the first queued task after a burst
     * persists the final state, the rest see a clean slate and no-op.
     * A failed write re-marks the batch dirty instead of poisoning the
     * queue — the next event persists the full state again.
     */
    async #flush(): Promise<void> {
        if (!this.#dirty) return;
        this.#dirty = false;
        try {
            await this.init();
            await this.#repo?.put(this.days);
        } catch {
            this.#dirty = true;
        }
    }

    /** Deletes the record and resets to the empty list (account reset). */
    async clear(): Promise<void> {
        await this.init();
        await this.#repo?.remove();
        this.days = [];
    }
}

export const statsStore = new StatsStore();

/** Today's bucket with the event applied, in ascending day order. */
function upsertToday(
    days: readonly DailyStat[],
    today: DayKey,
    kind: "correct" | "wrong" | "time",
    ms?: number
): DailyStat[] {
    const next = [...days];
    const index = next.findIndex((d) => d.day === today);
    const bucket: DailyStat =
        index >= 0 ? { ...next[index]! } : { day: today, correct: 0, wrong: 0, timeMs: 0 };
    if (kind === "correct") bucket.correct += 1;
    else if (kind === "wrong") bucket.wrong += 1;
    else if (ms !== undefined && ms > 0) bucket.timeMs += Math.floor(ms);
    if (index >= 0) {
        next[index] = bucket;
        return next;
    }
    // A clock set backwards can make "today" older than the newest
    // entry — insert sorted so the ascending invariant never breaks.
    const insertAt = next.findIndex((d) => d.day > today);
    if (insertAt === -1) next.push(bucket);
    else next.splice(insertAt, 0, bucket);
    return next;
}
