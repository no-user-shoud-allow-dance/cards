import { describe, expect, test } from "bun:test";
import { BOX_COUNT } from "#lib/core/learning/leitner";
import { cardIdFromString } from "#lib/core/deck/ids";
import type { FlashCard } from "#components/model/deckView";
import { boxGroupsOf, MOON_BOX } from "#components/model/display";

let nextId = 0;

/** One bare card in the given box (null state = never touched); `hidden` for the moon. */
function cardOf(box: number | null, hidden = false): FlashCard {
    nextId += 1;
    return {
        id: `deck/${nextId}`,
        cardId: cardIdFromString(`00000000000000${String(nextId).padStart(2, "0")}`),
        deckSlug: "deck",
        pureModeEnabled: false,
        reverseEnabled: false,
        front: `front ${nextId}`,
        back: `back ${nextId}`,
        tags: [],
        hidden,
        state: box === null ? null : { box, lapses: 0, lastReviewed: null, overviewDone: false },
    };
}

function labels(): { box: (n: number) => string; moon: string } {
    return { box: (n) => `Box ${n}`, moon: "Mond" };
}

describe("boxGroupsOf", () => {
    test("one group per Leitner box in order, plus the trailing moon box", () => {
        const groups = boxGroupsOf([cardOf(2)], labels());
        expect(groups.map((g) => g.box)).toEqual([1, 2, 3, 4, 5, BOX_COUNT, MOON_BOX]);
        expect(groups[groups.length - 1]!.moon).toBe(true);
        expect(groups.slice(0, BOX_COUNT).every((g) => g.moon !== true)).toBe(true);
    });

    test("cards partition by box; never-touched cards sit in box 1", () => {
        const groups = boxGroupsOf([cardOf(2), cardOf(null), cardOf(BOX_COUNT)], labels());
        expect(groups[0]!.cards).toHaveLength(1); // the stateless card
        expect(groups[1]!.cards).toHaveLength(1);
        expect(groups[BOX_COUNT - 1]!.cards).toHaveLength(1);
        expect(groups.slice(2, BOX_COUNT - 1).every((g) => g.cards.length === 0)).toBe(true);
    });

    test("the moon box lists every mooned card alongside its Leitner box", () => {
        const groups = boxGroupsOf([cardOf(3, true), cardOf(3)], labels());
        const moon = groups[groups.length - 1]!;
        expect(moon.moon).toBe(true);
        expect(moon.cards).toHaveLength(1);
        expect(groups[2]!.cards).toHaveLength(2); // the mooned card keeps its box
    });

    test("labels wire through: one per box, the moon label last", () => {
        const groups = boxGroupsOf([], labels());
        expect(groups.map((g) => g.label)).toEqual([
            ...Array.from({ length: BOX_COUNT }, (_, i) => `Box ${i + 1}`),
            "Mond",
        ]);
    });

    test("empty input: every group empty", () => {
        const groups = boxGroupsOf([], labels());
        expect(groups).toHaveLength(BOX_COUNT + 1);
        expect(groups.every((g) => g.cards.length === 0)).toBe(true);
    });
});
