import { isDayKey, type DayKey } from "#lib/core/primitives";
import { smallEngine } from "#lib/storage/detect";
import { readJson, writeJson } from "#lib/storage/engine";
import { STORAGE } from "#lib/storage/keys";

/**
 * Statistics repository — ONE versioned JSON record under kk-stats: the
 * device-local daily learning aggregates, one small entry per active day
 * (`day` + correct/wrong counts + study time). No event log, no
 * per-answer history: ~40 bytes per day bounds the record (a year ≈
 * 15 KB). The record never travels on the sync/share wire and is never
 * imported — it is THIS device's studying history, and the account
 * reset wipes it with the other app-local keys.
 */

/** One active day's learning aggregate. */
export interface DailyStat {
    /** Local calendar date of the day (`YYYY-MM-DD`). */
    day: DayKey;
    /** Correct answers that day. */
    correct: number;
    /** Wrong answers that day. */
    wrong: number;
    /** Active learning time that day in ms. */
    timeMs: number;
}

/** Record cap: two years of history; normalize drops the oldest beyond it. */
export const DAILY_STATS_CAP = 730;

/** Clamps a persisted count: negatives and fractions cannot exist. */
function clampCount(value: unknown): number | null {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    return Math.max(0, Math.floor(value));
}

/**
 * Coerces an unknown parsed value into valid daily stats: entries with
 * a real `YYYY-MM-DD` day and finite numeric counts survive (negatives
 * clamp to 0), everything else is dropped. Duplicate days merge by
 * summing (a clock set backwards can produce them); the result sorts
 * ascending by day and keeps only the newest DAILY_STATS_CAP entries.
 */
export function normalizeDailyStats(input: unknown): DailyStat[] {
    if (!Array.isArray(input)) return [];
    const byDay = new Map<string, DailyStat>();
    for (const item of input) {
        if (typeof item !== "object" || item === null) continue;
        const r = item as Record<string, unknown>;
        if (typeof r.day !== "string" || !isDayKey(r.day)) continue;
        const correct = clampCount(r.correct);
        const wrong = clampCount(r.wrong);
        const timeMs = clampCount(r.timeMs);
        if (correct === null || wrong === null || timeMs === null) continue;
        const prev = byDay.get(r.day);
        if (prev) {
            prev.correct += correct;
            prev.wrong += wrong;
            prev.timeMs += timeMs;
        } else {
            byDay.set(r.day, { day: r.day as DayKey, correct, wrong, timeMs });
        }
    }
    const sorted = [...byDay.values()].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
    return sorted.length > DAILY_STATS_CAP ? sorted.slice(sorted.length - DAILY_STATS_CAP) : sorted;
}

export interface StatsRepository {
    /** The persisted daily aggregates; the empty list when missing or corrupt. */
    get(): Promise<DailyStat[]>;
    /** Persists the aggregates (normalized: sorted, merged, capped). */
    put(stats: DailyStat[]): Promise<void>;
    /** Deletes the record (the store then resets to "no history"). */
    remove(): Promise<void>;
}

/** One tiny record, so the repository picks a small engine itself. */
export async function createStatsRepository(): Promise<StatsRepository> {
    const engine = await smallEngine();
    const key = STORAGE.localStorage.stats;
    return {
        async get() {
            return normalizeDailyStats(await readJson(engine, key));
        },
        async put(stats) {
            await writeJson(engine, key, normalizeDailyStats(stats));
        },
        async remove() {
            await engine.delete(key);
        },
    };
}
