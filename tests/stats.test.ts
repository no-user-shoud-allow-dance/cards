import { describe, expect, test } from "bun:test";
import {
    dayKeyAdd,
    dayKeyWeekday,
    isDayKey,
    makeDayKey,
    makeEpochMs,
    type DayKey,
} from "#lib/core/primitives";
import type { CardId } from "#lib/core/deck/ids";
import {
    DAILY_STATS_CAP,
    normalizeDailyStats,
    type DailyStat,
} from "#lib/repositories/statsRepository";
import { deckRows, heatmapWeeks, streakDays, totals } from "#components/model/statsView";
import type { CardProgress, FlashCard, LoadedDeck } from "#components/model/deckView";

// Tests construct day keys from string literals (the storage edge).
const day = (value: string): DayKey => value as DayKey;

/** The canonical `YYYY-MM-DD` form of a Date's local components. */
function localDayKey(date: Date): string {
    return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** A DailyStat fixture with defaults. */
function stat(dayKey: string, patch: Partial<DailyStat> = {}): DailyStat {
    return { day: day(dayKey), correct: 0, wrong: 0, timeMs: 0, ...patch };
}

describe("makeDayKey", () => {
    test("local midnight belongs to its own day, the ms before to the previous one", () => {
        const now = new Date();
        const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        expect(makeDayKey(makeEpochMs(midnight.getTime()))).toBe(localDayKey(now));
        expect(makeDayKey(makeEpochMs(midnight.getTime() - 1))).toBe(
            localDayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
        );
    });

    test("a local evening timestamp keeps its local date (D4)", () => {
        const evening = new Date(2024, 1, 29, 23, 45); // local 23:45 on leap day
        expect(makeDayKey(makeEpochMs(evening.getTime()))).toBe("2024-02-29");
    });

    test("zero-pads month and day", () => {
        const date = new Date(2023, 0, 5, 12); // local noon on Jan 5
        expect(makeDayKey(makeEpochMs(date.getTime()))).toBe("2023-01-05");
    });
});

describe("isDayKey", () => {
    test("accepts real calendar dates", () => {
        expect(isDayKey("2024-02-29")).toBe(true); // leap day
        expect(isDayKey("2023-01-01")).toBe(true);
        expect(isDayKey("2025-12-31")).toBe(true);
    });

    test("rejects impossible calendar dates", () => {
        expect(isDayKey("2023-02-30")).toBe(false);
        expect(isDayKey("2023-13-01")).toBe(false);
        expect(isDayKey("2023-00-10")).toBe(false);
        expect(isDayKey("2023-01-32")).toBe(false);
        expect(isDayKey("2023-02-29")).toBe(false); // not a leap year
    });

    test("rejects malformed strings", () => {
        for (const bad of ["2023-1-1", "20230101", "2023-01-01x", "abcd-ef-gh", "", "23-01-01"]) {
            expect(isDayKey(bad)).toBe(false);
        }
    });
});

describe("dayKeyAdd", () => {
    test("steps across months and leap days", () => {
        expect(dayKeyAdd(day("2024-02-28"), 1)).toBe("2024-02-29");
        expect(dayKeyAdd(day("2024-02-29"), 1)).toBe("2024-03-01");
        expect(dayKeyAdd(day("2025-02-28"), 1)).toBe("2025-03-01"); // no leap day
        expect(dayKeyAdd(day("2024-12-31"), 1)).toBe("2025-01-01");
    });

    test("steps backwards across year boundaries", () => {
        expect(dayKeyAdd(day("2025-01-01"), -1)).toBe("2024-12-31");
        expect(dayKeyAdd(day("2025-03-01"), -1)).toBe("2025-02-28");
        expect(dayKeyAdd(day("2024-03-01"), -2)).toBe("2024-02-28");
    });
});

describe("dayKeyWeekday", () => {
    test("Monday-based weekday (0 = Monday … 6 = Sunday)", () => {
        expect(dayKeyWeekday(day("2026-03-02"))).toBe(0); // Monday
        expect(dayKeyWeekday(day("2026-02-27"))).toBe(4); // Friday
        expect(dayKeyWeekday(day("2026-03-01"))).toBe(6); // Sunday
        expect(dayKeyWeekday(day("2024-02-29"))).toBe(3); // Thursday (leap day)
    });
});

describe("normalizeDailyStats", () => {
    test("non-array input yields the empty list", () => {
        expect(normalizeDailyStats(undefined)).toEqual([]);
        expect(normalizeDailyStats(null)).toEqual([]);
        expect(normalizeDailyStats({ day: "2024-01-01" })).toEqual([]);
        expect(normalizeDailyStats("kk-stats")).toEqual([]);
    });

    test("valid entries survive, sorted ascending by day", () => {
        const out = normalizeDailyStats([
            stat("2024-01-03", { correct: 2, wrong: 1, timeMs: 1000 }),
            stat("2024-01-01", { correct: 5, timeMs: 500 }),
        ]);
        expect(out).toEqual([
            { day: "2024-01-01", correct: 5, wrong: 0, timeMs: 500 },
            { day: "2024-01-03", correct: 2, wrong: 1, timeMs: 1000 },
        ]);
    });

    test("malformed entries are dropped", () => {
        const out = normalizeDailyStats([
            null,
            "day",
            42,
            { day: "2024-01-01" }, // no counts
            { day: "2024-01-01", correct: "3", wrong: 0, timeMs: 0 }, // string count
            { day: "2024-01-03", correct: 1, wrong: 0, timeMs: 10 }, // the valid one
            { day: "2024-1-1", correct: 1, wrong: 0, timeMs: 0 }, // bad format
            { day: "2024-02-30", correct: 1, wrong: 0, timeMs: 0 }, // impossible date
            { day: "2024-01-02", correct: 1, wrong: 0, timeMs: Number.NaN }, // NaN time
            { correct: 1, wrong: 0, timeMs: 0 }, // no day
        ]);
        expect(out).toEqual([{ day: "2024-01-03", correct: 1, wrong: 0, timeMs: 10 }]);
    });

    test("negatives clamp to zero, fractions floor", () => {
        const out = normalizeDailyStats([
            stat("2024-01-01", { correct: -5, wrong: -2.5, timeMs: -100 }),
            stat("2024-01-02", { correct: 2.7, wrong: 1.9, timeMs: 999.6 }),
        ]);
        expect(out).toEqual([
            { day: "2024-01-01", correct: 0, wrong: 0, timeMs: 0 },
            { day: "2024-01-02", correct: 2, wrong: 1, timeMs: 999 },
        ]);
    });

    test("duplicate days merge by summing", () => {
        const out = normalizeDailyStats([
            stat("2024-01-01", { correct: 1, wrong: 1, timeMs: 100 }),
            stat("2024-01-01", { correct: 2, wrong: 3, timeMs: 200 }),
            stat("2023-12-31", { correct: 4 }),
        ]);
        expect(out).toEqual([
            { day: "2023-12-31", correct: 4, wrong: 0, timeMs: 0 },
            { day: "2024-01-01", correct: 3, wrong: 4, timeMs: 300 },
        ]);
    });

    test("caps at DAILY_STATS_CAP entries, oldest dropped", () => {
        const input: DailyStat[] = [];
        for (let i = 0; i < DAILY_STATS_CAP + 5; i++) {
            input.push(stat(localDayKey(new Date(2020, 0, 1 + i)), { correct: i }));
        }
        const out = normalizeDailyStats(input);
        expect(out.length).toBe(DAILY_STATS_CAP);
        // The first five days (i = 0..4) are gone; the newest survives.
        expect(out[0]!.day as string).toBe(localDayKey(new Date(2020, 0, 6)));
        expect(out.at(-1)!.correct).toBe(DAILY_STATS_CAP + 4);
    });
});

// ── statsView derivations ────────────────────────────────────────────

describe("streakDays", () => {
    const today = day("2024-03-10");
    const ago = (n: number): DayKey => dayKeyAdd(today, -n);

    test("empty history yields zero", () => {
        expect(streakDays([], today)).toBe(0);
    });

    test("today-only activity yields one", () => {
        expect(streakDays([stat("2024-03-10", { correct: 1 })], today)).toBe(1);
        expect(streakDays([stat("2024-03-10", { wrong: 2 })], today)).toBe(1);
    });

    test("counts consecutive days ending today", () => {
        const days = [ago(2), ago(1), today].map((d) => stat(d, { correct: 1 }));
        expect(streakDays(days, today)).toBe(3);
    });

    test("a gap at yesterday cuts the streak to today only", () => {
        const days = [ago(2), ago(3), today].map((d) => stat(d, { correct: 1 }));
        expect(streakDays(days, today)).toBe(1);
    });

    test("keeps a streak that ended yesterday (not yet studied today)", () => {
        const days = [ago(1), ago(2)].map((d) => stat(d, { correct: 1 }));
        expect(streakDays(days, today)).toBe(2);
    });

    test("activity older than yesterday does not count", () => {
        const days = [ago(2), ago(3)].map((d) => stat(d, { correct: 1 }));
        expect(streakDays(days, today)).toBe(0);
    });

    test("days with only study time are not active days", () => {
        const days = [stat("2024-03-09", { timeMs: 5000 }), stat("2024-03-10", { timeMs: 2000 })];
        expect(streakDays(days, today)).toBe(0);
    });
});

describe("heatmapWeeks", () => {
    const today = day("2024-03-10"); // a Sunday

    test("builds weeks columns of 7 rows, first cell on a Monday", () => {
        const columns = heatmapWeeks([], 12, today);
        expect(columns.length).toBe(12);
        for (const column of columns) expect(column.length).toBe(7);
        expect(dayKeyWeekday(columns[0]![0]!.day)).toBe(0);
    });

    test("the last column ends on today, at today's weekday row", () => {
        const columns = heatmapWeeks([], 12, today);
        const last = columns.at(-1)!;
        expect(last[dayKeyWeekday(today)]!.day as string).toBe("2024-03-10");
    });

    test("days after today are future placeholders, earlier days are not", () => {
        const columns = heatmapWeeks([], 12, today);
        const flat = columns.flat();
        expect(flat.filter((c) => c.future).every((c) => c.day > (today as string))).toBe(true);
        expect(flat.filter((c) => !c.future).every((c) => c.day <= (today as string))).toBe(true);
        expect(flat.filter((c) => c.future).length).toBe(6 - dayKeyWeekday(today));
    });

    test("buckets each day's answers into its cell", () => {
        const days = [
            stat("2024-03-10", { correct: 3, wrong: 1 }),
            stat("2024-03-04", { correct: 2 }),
        ];
        const cellOf = (key: string) =>
            heatmapWeeks(days, 12, today)
                .flat()
                .find((c) => (c.day as string) === key)!;
        expect(cellOf("2024-03-10")).toMatchObject({ correct: 3, wrong: 1, future: false });
        expect(cellOf("2024-03-04")).toMatchObject({ correct: 2, wrong: 0, future: false });
        // History-less days count as zero.
        expect(cellOf("2024-03-05")).toMatchObject({ correct: 0, wrong: 0 });
    });

    test("days outside the window are not part of the grid", () => {
        const days = [stat("2023-01-01", { correct: 9 })];
        const flat = heatmapWeeks(days, 12, today).flat();
        expect(flat.some((c) => (c.day as string) === "2023-01-01")).toBe(false);
    });
});

describe("totals", () => {
    test("sums answers, time and active days", () => {
        const days = [
            stat("2024-03-08", { correct: 4, wrong: 1, timeMs: 3000 }),
            stat("2024-03-09", { wrong: 2, timeMs: 1000 }),
            stat("2024-03-10", { timeMs: 500 }),
        ];
        expect(totals(days)).toEqual({
            correct: 4,
            wrong: 3,
            answers: 7,
            timeMs: 4500,
            activeDays: 2,
        });
    });

    test("empty history yields zeros", () => {
        expect(totals([])).toEqual({ correct: 0, wrong: 0, answers: 0, timeMs: 0, activeDays: 0 });
    });
});

describe("deckRows", () => {
    function progress(patch: Partial<CardProgress>): CardProgress {
        return { box: 1, lapses: 0, lastReviewed: null, overviewDone: false, ...patch };
    }

    function card(id: string, state: CardProgress | null): FlashCard {
        return {
            id,
            cardId: id as CardId,
            deckSlug: "latein-a",
            pureModeEnabled: false,
            reverseEnabled: false,
            front: id,
            back: id,
            tags: [],
            hidden: false,
            state,
        };
    }

    function loadedDeck(patch: Partial<LoadedDeck>): LoadedDeck {
        return {
            slug: "latein-a",
            folders: [],
            name: "Latein A",
            deckType: "latin",
            pureMode: true,
            pureModeEnabled: false,
            reverseEnabled: false,
            title: "Latein A",
            meta: {},
            cards: [],
            errors: [],
            tags: [],
            streak: 0,
            studyTimeMs: 0,
            overviewComplete: false,
            hasProgress: false,
            ...patch,
        };
    }

    test("compiles counts, lapses and last activity per deck", () => {
        const deck = loadedDeck({
            cards: [
                card("a", progress({ box: 6 })),
                card("b", progress({ box: 3, lapses: 2, lastReviewed: 100 })),
                card("c", progress({ box: 1, lapses: 1, lastReviewed: 300 })),
                card("d", null),
            ],
            studyTimeMs: 9000,
        });
        expect(deckRows([deck])).toEqual([
            {
                slug: "latein-a",
                name: "Latein A",
                total: 4,
                learned: 1,
                boxCounts: [2, 0, 1, 0, 0, 1],
                studyTimeMs: 9000,
                lapses: 3,
                lastReviewed: 300,
            },
        ]);
    });

    test("sorts most recently studied first, never-studied last", () => {
        const a = loadedDeck({
            slug: "a",
            name: "A",
            cards: [card("a", progress({ lastReviewed: 100 }))],
        });
        const b = loadedDeck({
            slug: "b",
            name: "B",
            cards: [card("b", progress({ lastReviewed: 500 }))],
        });
        const c = loadedDeck({ slug: "c", name: "C", cards: [card("c", null)] });
        const d = loadedDeck({
            slug: "d",
            name: "D",
            cards: [card("d", progress({ lastReviewed: 500 }))],
        });
        expect(deckRows([a, b, c, d]).map((r) => r.slug)).toEqual(["b", "d", "a", "c"]);
    });
});
