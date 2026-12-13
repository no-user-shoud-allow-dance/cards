import { describe, expect, test } from "bun:test";
import { makeEpochMs } from "#lib/core/primitives";
import { cardIdFromString } from "#lib/core/deck/ids";
import { deckHashFromString } from "#lib/core/deck/hash";
import { makeBox } from "#lib/core/learning/leitner";
import { newDeckState, type CardState } from "#lib/core/learning/state";
import {
    boxDistribution,
    overviewProgress,
    problemCards,
    progressRatio,
    tagStats,
    type FlashCardLike,
} from "#lib/core/learning/stats";
import { makeRawMarkdown, makeTag, parse } from "#lib/core/deck/parse";
import type { Card } from "#lib/core/deck/document";

const c1 = cardIdFromString("0000000000000001");
const c2 = cardIdFromString("0000000000000002");
const c3 = cardIdFromString("0000000000000003");

function mkCard(id: typeof c1): Card {
    return {
        id,
        front: { plain: id, spans: [], images: [] },
        back: { plain: "b", spans: [], images: [] },
        hints: [],
        tags: [],
        hidden: false,
    };
}
const cards = [mkCard(c1), mkCard(c2), mkCard(c3)];
const state = (box: number): CardState => ({
    cardId: c1,
    box: makeBox(box),
    lapses: 0,
    lastReviewed: null,
    overviewDone: false,
});

describe("boxDistribution", () => {
    test("cards without state count as box 1", () => {
        expect(boxDistribution(cards, { [c1]: state(3) })).toEqual([2, 0, 1, 0, 0, 0]);
    });
    test("empty deck", () => {
        expect(boxDistribution([], {})).toEqual([0, 0, 0, 0, 0, 0]);
    });
});

describe("progressRatio", () => {
    test("box 1 = 0%, last box = 100%, averaged", () => {
        expect(progressRatio([], {})).toBe(0);
        expect(progressRatio(cards, {})).toBe(0);
        // c1 in box 3 → (3-1)/5 = 0.4; others 0 → 0.4/3
        expect(progressRatio(cards, { [c1]: state(3) })).toBeCloseTo(0.4 / 3, 10);
        expect(progressRatio(cards, { [c1]: state(6), [c2]: state(6), [c3]: state(6) })).toBe(1);
    });
});

describe("tagStats", () => {
    test("per-tag totals, learned and hidden counts", () => {
        const doc = parse(
            makeRawMarkdown(
                "# T\namo - lieben #verb\nportare - tragen #verb *\nhello - hallo #eng\n"
            )
        );
        const states = {
            [doc.cards[0]!.id]: state(6),
            [doc.cards[1]!.id]: { ...state(1), cardId: doc.cards[1]!.id },
        };
        const stats = tagStats(doc, states);
        expect(stats[makeTag("verb")]).toEqual({ total: 2, learned: 1, hidden: 1 });
        expect(stats[makeTag("eng")]).toEqual({ total: 1, learned: 0, hidden: 0 });
    });
});

describe("overviewProgress", () => {
    test("seen/total pair, capped at cardCount", () => {
        const hash = deckHashFromString("0123456789abcdef");
        let s = newDeckState(hash, makeEpochMs(0));
        s = {
            ...s,
            cards: {
                [c1]: { ...state(1), overviewDone: true },
                [c2]: { ...state(1), cardId: c2, overviewDone: true },
            },
        };
        expect(overviewProgress(s, 5)).toEqual({ seen: 2, total: 5 });
        expect(overviewProgress(s, 1)).toEqual({ seen: 1, total: 1 });
    });
});

const c4 = cardIdFromString("0000000000000004");
const c5 = cardIdFromString("0000000000000005");

/** One compiled card of the minimal structural input (plan #9 §5.1). */
function seen(
    viewId: string,
    cardId: typeof c1,
    box: number,
    lapses: number,
    lastReviewed: number | null
): FlashCardLike {
    return { id: viewId, cardId, state: { box, lapses, lastReviewed } };
}

describe("problemCards", () => {
    test("qualifies only unlearned cards with at least two lapses", () => {
        const decks = [
            {
                slug: "a",
                cards: [
                    seen("a/0", c1, 2, 2, 100),
                    seen("a/1", c2, 1, 1, 100), // one lapse: noise, not a problem
                    seen("a/2", c3, 6, 9, 100), // learned: not a problem anymore
                    seen("a/3", c4, 1, 0, null), // never answered
                ],
            },
        ];
        expect(problemCards(decks)).toEqual([
            {
                deckSlug: "a",
                cardId: c1,
                viewId: "a/0",
                lapses: 2,
                box: makeBox(2),
                lastReviewed: makeEpochMs(100),
            },
        ]);
    });

    test("orders by lapses desc, recency of the last review as the tie-break", () => {
        const decks = [
            { slug: "a", cards: [seen("a/0", c1, 1, 3, 100), seen("a/1", c2, 1, 5, 50)] },
            {
                slug: "b",
                cards: [
                    seen("b/0", c3, 2, 5, 200),
                    seen("b/1", c4, 1, 3, 300),
                    seen("b/2", c5, 1, 3, null), // never reviewed sorts oldest
                ],
            },
        ];
        expect(problemCards(decks).map((card) => card.viewId)).toEqual([
            "b/0",
            "a/1",
            "b/1",
            "a/0",
            "b/2",
        ]);
    });

    test("caps at 20 by default, a custom cap is respected", () => {
        const cards = Array.from({ length: 25 }, (_, i) =>
            seen(`a/${i}`, cardIdFromString(i.toString(16).padStart(16, "0")), 1, 2, 0)
        );
        expect(problemCards([{ slug: "a", cards }])).toHaveLength(20);
        expect(problemCards([{ slug: "a", cards }], 3)).toHaveLength(3);
    });

    test("empty input and cards without state", () => {
        expect(problemCards([])).toEqual([]);
        expect(problemCards([{ slug: "a", cards: [seen("a/0", c1, 1, 0, null)] }])).toEqual([]);
    });
});
