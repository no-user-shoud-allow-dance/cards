import { BOX_COUNT } from "#lib/core/learning/leitner";
import { dayKeyAdd, dayKeyWeekday, type DayKey } from "#lib/core/primitives";
import type { DailyStat } from "#lib/repositories/statsRepository";
import type { LoadedDeck } from "#components/model/deckView";

/**
 * Pure derivations for the /stats route (bun-testable, no Svelte): the
 * daily streak, the heatmap grid, the history totals and the per-deck
 * rows. All date math runs on the local DayKey calendar via the core
 * day helpers — never on UTC days — so a session across local midnight
 * lands seamlessly in the right day buckets.
 */

/** Rows of the heatmap grid: Monday … Sunday (ISO weekday order). */
const WEEKDAYS = 7;

/** One heatmap cell: a calendar day and its recorded answers. */
export interface HeatCell {
    day: DayKey;
    correct: number;
    wrong: number;
    /** After today — rendered as an invisible placeholder. */
    future: boolean;
}

/**
 * The daily learning streak: consecutive days with at least one answer
 * (`correct + wrong > 0`), ending today or yesterday — a learner keeps
 * the streak earned yesterday until they answer again today.
 */
export function streakDays(days: readonly DailyStat[], today: DayKey): number {
    const active = new Set(days.filter((d) => d.correct + d.wrong > 0).map((d) => d.day));
    const yesterday = dayKeyAdd(today, -1);
    let current: DayKey | null = active.has(today)
        ? today
        : active.has(yesterday)
          ? yesterday
          : null;
    let streak = 0;
    while (current !== null && active.has(current)) {
        streak++;
        current = dayKeyAdd(current, -1);
    }
    return streak;
}

/**
 * The heatmap grid as `weeks` columns of 7 cells each (column-major,
 * row 0 = Monday): the last column ends on today's weekday row, the
 * first starts on the Monday of the week `weeks - 1` weeks back. Days
 * without a record count as zero; days after today are `future`.
 */
export function heatmapWeeks(
    days: readonly DailyStat[],
    weeks: number,
    today: DayKey
): HeatCell[][] {
    const byDay = new Map(days.map((d) => [d.day, d]));
    const start = dayKeyAdd(today, -(dayKeyWeekday(today) + (weeks - 1) * WEEKDAYS));
    const columns: HeatCell[][] = [];
    for (let c = 0; c < weeks; c++) {
        const column: HeatCell[] = [];
        for (let r = 0; r < WEEKDAYS; r++) {
            const day = dayKeyAdd(start, c * WEEKDAYS + r);
            const stat = byDay.get(day);
            column.push({
                day,
                correct: stat?.correct ?? 0,
                wrong: stat?.wrong ?? 0,
                future: day > today,
            });
        }
        columns.push(column);
    }
    return columns;
}

/** Totals over the whole recorded history. */
export interface StatsTotals {
    correct: number;
    wrong: number;
    /** correct + wrong. */
    answers: number;
    timeMs: number;
    /** Days with at least one answer. */
    activeDays: number;
}

export function totals(days: readonly DailyStat[]): StatsTotals {
    let correct = 0;
    let wrong = 0;
    let timeMs = 0;
    let activeDays = 0;
    for (const d of days) {
        correct += d.correct;
        wrong += d.wrong;
        timeMs += d.timeMs;
        if (d.correct + d.wrong > 0) activeDays++;
    }
    return { correct, wrong, answers: correct + wrong, timeMs, activeDays };
}

/** Per-deck row values for the "Pro Stapel" table. */
export interface StatsDeckRow {
    slug: string;
    name: string;
    /** Total card count. */
    total: number;
    /** Cards in the learned box (BOX_COUNT). */
    learned: number;
    /** Card count per box (index 0 = box 1 … last = learned) — feeds BoxStrip. */
    boxCounts: number[];
    studyTimeMs: number;
    /** Summed wrong answers (lapses) across the deck's cards. */
    lapses: number;
    /** Newest lastReviewed of the deck's cards; null when never studied. */
    lastReviewed: number | null;
}

/**
 * Compiles the per-deck rows from the loaded decks, most recently
 * studied first (name as the tie-break). Per-deck current state is
 * derived live here — the device-local history stays global.
 */
export function deckRows(decks: readonly LoadedDeck[]): StatsDeckRow[] {
    const rows = decks.map((deck): StatsDeckRow => {
        const boxCounts = Array.from({ length: BOX_COUNT }, () => 0);
        let lapses = 0;
        let lastReviewed: number | null = null;
        for (const card of deck.cards) {
            const box = card.state?.box ?? 1;
            if (box >= 1 && box <= BOX_COUNT) boxCounts[box - 1]!++;
            lapses += card.state?.lapses ?? 0;
            const reviewed = card.state?.lastReviewed ?? null;
            if (reviewed !== null && (lastReviewed === null || reviewed > lastReviewed)) {
                lastReviewed = reviewed;
            }
        }
        return {
            slug: deck.slug,
            name: deck.name,
            total: deck.cards.length,
            learned: boxCounts[BOX_COUNT - 1] ?? 0,
            boxCounts,
            studyTimeMs: deck.studyTimeMs,
            lapses,
            lastReviewed,
        };
    });
    return rows.sort(
        (a, b) => (b.lastReviewed ?? -1) - (a.lastReviewed ?? -1) || a.name.localeCompare(b.name)
    );
}
