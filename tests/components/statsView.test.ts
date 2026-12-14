import { describe, expect, test } from "bun:test";
import { makeBox } from "#lib/core/learning/leitner";
import type { CardState, DeckState } from "#lib/core/learning/state";
import { makeEpochMs } from "#lib/core/primitives";
import { makeSlug, type Slug } from "#lib/core/deck/identity";
import type { CardId } from "#lib/core/deck/ids";
import type { DeckDocument, DeckType } from "#lib/core/deck/document";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import { entryToLoadedDeck, type LoadedDeck } from "#components/model/deckView";
import { PROBLEM_SLUG, problemRows, problemSessionSource } from "#components/model/statsView";

const SLUG_A = makeSlug("0123456789abcdef", "ab12");
const SLUG_B = makeSlug("ffffffffffffffff", "ef56");

/** Parsed doc, with the optional explicit type the facade's add() also sets. */
function docOf(markdown: string, type?: DeckType): DeckDocument {
    const parsed = parse(makeRawMarkdown(markdown));
    return type ? { ...parsed, type } : parsed;
}

/** One answered CardState with the lapse/review fields the selection reads. */
function cardStateOf(
    cardId: CardId,
    box: number,
    lapses: number,
    reviewedAt: number | null
): CardState {
    return {
        cardId,
        box: makeBox(box),
        lapses,
        lastReviewed: reviewedAt === null ? null : makeEpochMs(reviewedAt),
        overviewDone: false,
    };
}

/** A deck's kk-state record; only the fields the view compiles matter. */
function deckStateOf(cards: CardState[], studyTime = 0): DeckState {
    const record: Record<string, CardState> = {};
    for (const card of cards) record[card.cardId] = card;
    return {
        deckHash: "h" as DeckState["deckHash"],
        updatedAt: makeEpochMs(0),
        streak: 0,
        studyTime,
        cards: record,
    };
}

/** A compiled deck whose cards carry the given per-card states. */
function problemDeckOf(
    markdown: string,
    slug: Slug,
    states: CardState[],
    studyTime = 0,
    type?: DeckType
): LoadedDeck {
    return entryToLoadedDeck(
        { slug, createdAt: makeEpochMs(0), doc: docOf(markdown, type) },
        {
            errors: [],
            folders: [],
            state: deckStateOf(states, studyTime),
            pureModeDefault: false,
        }
    );
}

describe("problemRows", () => {
    test("joins the qualified selection with its decks, in selection order", () => {
        const docA = docOf("# A\namo - lieben\nportare - tragen\n", "latin");
        const deckA = problemDeckOf(
            "# A\namo - lieben\nportare - tragen\n",
            SLUG_A,
            [
                cardStateOf(docA.cards[0]!.id, 2, 5, 200),
                cardStateOf(docA.cards[1]!.id, 1, 1, 100), // one lapse: noise
            ],
            100
        );
        const docB = docOf("# B\nhello - hallo\n", "english");
        const deckB = problemDeckOf(
            "# B\nhello - hallo\n",
            SLUG_B,
            [cardStateOf(docB.cards[0]!.id, 3, 5, 900)],
            200
        );

        const rows = problemRows([deckA, deckB]);

        // Same lapses: the more recently reviewed card leads.
        expect(rows.map((row) => row.card.id)).toEqual([`${SLUG_B}/0`, `${SLUG_A}/0`]);
        expect(rows[0]?.deck.slug).toBe(SLUG_B);
        expect(rows[0]?.card.deckSlug).toBe(SLUG_B);
        expect(rows[1]?.deck.name).toBe("A");
        expect(rows[1]?.card.state?.lapses).toBe(5);
    });

    test("caps the section at 20 rows", () => {
        const lines = Array.from({ length: 25 }, (_, i) => `w${i} - t${i}`).join("\n");
        const doc = docOf(`# Big\n${lines}`);
        const states = doc.cards.map((card) => cardStateOf(card.id, 1, 2, 0));
        const deck = problemDeckOf(`# Big\n${lines}`, SLUG_A, states);

        expect(problemRows([deck])).toHaveLength(20);
    });
});

describe("problemSessionSource", () => {
    test("builds the set-shaped source over the problem rows", () => {
        const docA = docOf("# A\namo - lieben\n", "latin");
        const deckA = problemDeckOf(
            "# A\namo - lieben\n",
            SLUG_A,
            [cardStateOf(docA.cards[0]!.id, 2, 4, 100)],
            100
        );
        const docB = docOf("# B\nhello - hallo\n", "english");
        const deckB = problemDeckOf(
            "# B\nhello - hallo\n",
            SLUG_B,
            [cardStateOf(docB.cards[0]!.id, 1, 6, 300)],
            200
        );

        const source = problemSessionSource(problemRows([deckA, deckB]), "Problemrunde");

        expect(source.slug).toBe(PROBLEM_SLUG);
        expect(source.name).toBe("Problemrunde");
        // The cards keep their own decks — the source slug is only a name.
        expect(source.cards.map((card) => card.deckSlug)).toEqual([SLUG_B, SLUG_A]);
        expect(source.deckType).toBe("english");
        expect(source.totalCount).toBe(2);
        expect(source.studyTimeMs).toBe(300);
        expect(source.overviewComplete).toBe(false);
        expect(source.hasProgress).toBe(true);
    });

    test("groups one summary per member deck, in row order", () => {
        const docA = docOf("# A\namo - lieben\nportare - tragen\n", "latin");
        const deckA = problemDeckOf("# A\namo - lieben\nportare - tragen\n", SLUG_A, [
            cardStateOf(docA.cards[0]!.id, 2, 5, 900),
            cardStateOf(docA.cards[1]!.id, 3, 4, 800),
        ]);
        const docB = docOf("# B\nhello - hallo\n", "english");
        const deckB = problemDeckOf("# B\nhello - hallo\n", SLUG_B, [
            cardStateOf(docB.cards[0]!.id, 1, 3, 700),
        ]);

        const source = problemSessionSource(problemRows([deckA, deckB]), "Problemrunde");

        expect(source.decks).toEqual([
            {
                slug: SLUG_A,
                name: "A",
                // The fixture decks carry no folders — »Eigene« (#52).
                folder: "Eigene",
                count: 2,
                learnedCount: 0,
                studyTimeMs: 0,
                hasErrors: false,
                // Latin offers a pure mode; default off, no override.
                pureModeEnabled: false,
            },
            {
                slug: SLUG_B,
                name: "B",
                folder: "Eigene",
                count: 1,
                learnedCount: 0,
                studyTimeMs: 0,
                hasErrors: false,
                pureModeEnabled: false,
            },
        ]);
        expect(source.cards).toHaveLength(3);
    });
});
