import { describe, expect, test } from "bun:test";
import { makeBox } from "#lib/core/learning/leitner";
import type { CardState } from "#lib/core/learning/state";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import { cardIdFromString } from "#lib/core/deck/ids";
import type { CardId } from "#lib/core/deck/ids";
import type { DeckDocument } from "#lib/core/deck/document";
import { swappedSides, tagsOf, type FlashCard } from "#components/model/deckView";
import { typedAnswer } from "#components/model/display";

function docOf(markdown: string): DeckDocument {
    return parse(makeRawMarkdown(markdown));
}

function stateOf(cardId: CardId, box: number): CardState {
    return {
        cardId,
        box: makeBox(box),
        lapses: 0,
        lastReviewed: null,
        overviewDone: false,
    };
}

describe("tagsOf", () => {
    test("one entry per tag, sorted, with learned/hidden aggregates", () => {
        const doc = docOf(
            "# T\namo - lieben #verb\nportare - tragen #verb *\nhello - hallo #alpha\n"
        );
        const states = {
            [doc.cards[0]!.id]: stateOf(doc.cards[0]!.id, 6),
            [doc.cards[1]!.id]: stateOf(doc.cards[1]!.id, 1),
        };
        const tags = tagsOf(doc, states);
        expect(tags.map((t) => t.tag)).toEqual(["alpha", "verb"]);
        expect(tags[1]!.stats).toEqual({ total: 2, learned: 1, hidden: 1 });
    });

    test("cards without state count as box 1 (not learned)", () => {
        const doc = docOf("# T\namo - lieben #verb\n");
        expect(tagsOf(doc, {})).toEqual([
            { tag: "verb", stats: { total: 1, learned: 0, hidden: 0 } },
        ]);
    });

    test("a tag whose cards are all mooned stays listed (discoverability)", () => {
        const doc = docOf("# T\na - b #sleep *\n");
        expect(tagsOf(doc, {})).toEqual([
            { tag: "sleep", stats: { total: 1, learned: 0, hidden: 1 } },
        ]);
    });

    test("deck without tags yields an empty overview", () => {
        expect(tagsOf(docOf("# T\namo - lieben\n"), {})).toEqual([]);
    });
});

describe("swappedSides", () => {
    const card: FlashCard = {
        id: "latein/0",
        cardId: cardIdFromString("0000000000000001"),
        deckSlug: "latein",
        pureModeEnabled: false,
        reverseEnabled: false,
        front: "amo [ich liebe]",
        back: "lieben",
        context: ":: Amo Romam.",
        tags: ["verb"],
        hidden: false,
        image: { alt: "Roma", url: "https://example.com/roma.png" },
        state: { box: 2, lapses: 1, lastReviewed: 1234, overviewDone: true },
    };

    test("exchanges front and back; hints travel with their side", () => {
        const swapped = swappedSides(card);
        expect(swapped.front).toBe("lieben");
        expect(swapped.back).toBe("amo [ich liebe]");
    });

    test("ids, state and the trailing image stay untouched", () => {
        const swapped = swappedSides(card);
        expect(swapped.id).toBe(card.id);
        expect(swapped.cardId).toBe(card.cardId);
        expect(swapped.state).toBe(card.state);
        expect(swapped.image).toBe(card.image);
        expect(swapped.context).toBe(card.context);
        expect(swapped.tags).toBe(card.tags);
        expect(swapped.hidden).toBe(false);
    });

    test("the original card is not mutated", () => {
        swappedSides(card);
        expect(card.front).toBe("amo [ich liebe]");
        expect(card.back).toBe("lieben");
    });

    test("inline image tokens live in the side strings and travel along", () => {
        const withToken: FlashCard = {
            ...card,
            front: "amo ![Roma](https://example.com/roma.png)",
            back: "lieben",
        };
        const swapped = swappedSides(withToken);
        expect(swapped.back).toContain("![Roma](https://example.com/roma.png)");
        expect(swapped.front).toBe("lieben");
    });
});

describe("typedAnswer", () => {
    const card: FlashCard = {
        id: "latein/0",
        cardId: cardIdFromString("0000000000000002"),
        deckSlug: "latein",
        pureModeEnabled: false,
        reverseEnabled: false,
        front: "amo",
        back: "ἀγάπη [Liebe] **!**",
        tags: [],
        hidden: false,
        state: null,
    };

    test("hint brackets resolve to their content (the learner types the visible text)", () => {
        expect(typedAnswer(card)).toBe("ἀγάπη Liebe !");
    });

    test("inline formatting is stripped and image tokens become alt text", () => {
        const withImage: FlashCard = {
            ...card,
            back: "**lieben** ![Roma](https://example.com/roma.png)",
        };
        expect(typedAnswer(withImage)).toBe("lieben Roma");
    });

    test("on a reversed card the swapped side is the typed target (#6 composition)", () => {
        const reversed = swappedSides({ ...card, reverseEnabled: true });
        expect(typedAnswer(reversed)).toBe("amo");
    });
});
