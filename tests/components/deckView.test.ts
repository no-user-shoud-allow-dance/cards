import { describe, expect, test } from "bun:test";
import { makeBox } from "#lib/core/learning/leitner";
import type { CardState } from "#lib/core/learning/state";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import type { CardId } from "#lib/core/deck/ids";
import type { DeckDocument } from "#lib/core/deck/document";
import { tagsOf } from "#components/model/deckView";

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
