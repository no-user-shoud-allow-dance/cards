import { describe, expect, test } from "bun:test";
import { makeBox } from "#lib/core/learning/leitner";
import type { CardState, DeckState } from "#lib/core/learning/state";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import type { CardId } from "#lib/core/deck/ids";
import { makeEpochMs } from "#lib/core/primitives";
import { FOLDER_DEFAULT, makeSlug, parseDeckTitle, type Slug } from "#lib/core/deck/identity";
import type { DeckDocument, DeckType } from "#lib/core/deck/document";
import { entryToLoadedDeck, type LoadedDeck } from "#components/model/deckView";
import type { DeckViewInput } from "#components/model/deckView";
import type { SetPickerRow } from "#components/model/sets.svelte";
import { compileLoadedSet, groupRowsByFolder, setSectionKey } from "#components/model/setView";
import type { SetRecord } from "#lib/repositories/setsRepository";

const SLUG_A = makeSlug("0123456789abcdef", "ab12");
const SLUG_B = makeSlug("ffffffffffffffff", "ef56");

/** Parsed doc, with the optional explicit type the facade's add() also sets. */
function docOf(markdown: string, type?: DeckType): DeckDocument {
    const parsed = parse(makeRawMarkdown(markdown));
    return type ? { ...parsed, type } : parsed;
}

/** One answered/overviewed CardState for the box/overview fixtures. */
function stateOf(cardId: CardId, box: number, overviewDone = false): CardState {
    return { cardId, box: makeBox(box), lapses: 0, lastReviewed: null, overviewDone };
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

function loadedDeckOf(
    markdown: string,
    slug: Slug,
    view: Partial<Pick<DeckViewInput, "errors" | "folders" | "state" | "pureModeDefault">> = {},
    type?: DeckType
): LoadedDeck {
    return entryToLoadedDeck(
        { slug, createdAt: makeEpochMs(0), doc: docOf(markdown, type) },
        {
            errors: view.errors ?? [],
            folders: view.folders ?? [],
            state: view.state,
            pureModeDefault: view.pureModeDefault ?? false,
        }
    );
}

function setRecordOf(deckSlugs: Slug[]): SetRecord {
    return {
        slug: makeSlug("aaaaaaaaaaaaaaaa", "aa11"),
        name: parseDeckTitle("Buch: Lektion 1 + 2"),
        deckSlugs,
        createdAt: makeEpochMs(0),
        updatedAt: makeEpochMs(0),
    };
}

describe("compileLoadedSet", () => {
    test("concatenates the member cards in member order with per-deck fields", () => {
        const deckA = loadedDeckOf("# A\namo - lieben\nportare - tragen\n", SLUG_A);
        const deckB = loadedDeckOf("# B\nhello - hallo\n", SLUG_B);
        const set = compileLoadedSet(setRecordOf([SLUG_A, SLUG_B]), [deckA, deckB]);

        expect(set.cards.map((c) => c.id)).toEqual([`${SLUG_A}/0`, `${SLUG_A}/1`, `${SLUG_B}/0`]);
        // Every card carries its own deck for the session dispatches.
        expect(set.cards.map((c) => c.deckSlug)).toEqual([SLUG_A, SLUG_A, SLUG_B]);
        expect(set.decks.map((d) => d.slug)).toEqual([SLUG_A, SLUG_B]);
        expect(set.decks[0]).toMatchObject({ name: "A", count: 2, hasErrors: false });
        expect(set.slug).toBe(setRecordOf([]).slug);
        expect(set.name).toBe("Buch: Lektion 1 + 2");
    });

    test("the deck type derives from the first member; an empty set has none", () => {
        const deckA = loadedDeckOf(
            "# A\namo - lieben\n",
            SLUG_A,
            { pureModeDefault: true },
            "latin"
        );
        const deckB = loadedDeckOf("# B\nἀγάπη - Liebe\n", SLUG_B);
        const typed = compileLoadedSet(setRecordOf([SLUG_A, SLUG_B]), [deckA, deckB]);
        expect(typed.deckType).toBe("latin");

        const empty = compileLoadedSet(setRecordOf([]), []);
        expect(empty.deckType).toBeUndefined();
        expect(empty.cards).toEqual([]);
        expect(empty.totalCount).toBe(0);
        expect(empty.learnedCount).toBe(0);
        expect(empty.studyTimeMs).toBe(0);
        expect(empty.overviewComplete).toBe(false);
        expect(empty.hasProgress).toBe(false);
    });

    test("ghost slugs never arrive here — the facade filters upstream", () => {
        const deckB = loadedDeckOf("# B\nhello - hallo\n", SLUG_B);
        // The record still lists a deleted deck's slug; the facade passes
        // only the existing members — compileLoadedSet trusts that list.
        const set = compileLoadedSet(setRecordOf([makeSlug("dddddddddddddddd", "dead"), SLUG_B]), [
            deckB,
        ]);
        expect(set.decks.map((d) => d.slug)).toEqual([SLUG_B]);
        expect(set.cards).toHaveLength(1);
    });

    test("aggregates: learned, totals, study time, overview, progress", () => {
        const docA = docOf("# A\namo - lieben\nportare - tragen\n");
        const deckA = loadedDeckOf("# A\namo - lieben\nportare - tragen\n", SLUG_A, {
            state: deckStateOf(
                [stateOf(docA.cards[0]!.id, 6, true), stateOf(docA.cards[1]!.id, 1, true)],
                90_000
            ),
        });
        const docB = docOf("# B\nhello - hallo\n");
        const deckB = loadedDeckOf("# B\nhello - hallo\n", SLUG_B, {
            state: deckStateOf([stateOf(docB.cards[0]!.id, 3, true)], 30_000),
            errors: ["Karten ohne Rückseite"],
        });
        const set = compileLoadedSet(setRecordOf([SLUG_A, SLUG_B]), [deckA, deckB]);

        expect(set.totalCount).toBe(3);
        expect(set.learnedCount).toBe(1);
        expect(set.studyTimeMs).toBe(120_000);
        // Every card was seen in the overview → the derived flag is true.
        expect(set.overviewComplete).toBe(true);
        expect(set.hasProgress).toBe(true);
        expect(set.decks[0]).toMatchObject({ learnedCount: 1, studyTimeMs: 90_000 });
        expect(set.decks[1]!.hasErrors).toBe(true);

        // One un-overviewed card flips the derived completion back off.
        const docC = docOf("# C\namo - lieben\n");
        const deckC = loadedDeckOf("# C\namo - lieben\n", SLUG_A, {
            state: deckStateOf([stateOf(docC.cards[0]!.id, 2, false)]),
        });
        const partial = compileLoadedSet(setRecordOf([SLUG_A]), [deckC]);
        expect(partial.overviewComplete).toBe(false);
        expect(partial.hasProgress).toBe(true);
    });

    test("member summaries carry each member's effective pure mode (#44)", () => {
        // All four quadrants: default on/off, pinned on/off.
        const followsDefaultOn = loadedDeckOf(
            "# A\namo - lieben\n",
            SLUG_A,
            { pureModeDefault: true },
            "latin"
        );
        const pinnedOff = loadedDeckOf(
            "# B\namo - lieben\n",
            SLUG_B,
            { state: { ...deckStateOf([]), pureMode: false }, pureModeDefault: true },
            "latin"
        );
        const followsDefaultOff = loadedDeckOf("# C\namo - lieben\n", SLUG_A, {}, "latin");
        const pinnedOn = loadedDeckOf(
            "# D\namo - lieben\n",
            SLUG_B,
            { state: { ...deckStateOf([]), pureMode: true } },
            "latin"
        );
        const set = compileLoadedSet(setRecordOf([SLUG_A, SLUG_B, SLUG_A, SLUG_B]), [
            followsDefaultOn,
            pinnedOff,
            followsDefaultOff,
            pinnedOn,
        ]);
        expect(set.decks.map((deck) => deck.pureModeEnabled)).toEqual([true, false, false, true]);
    });

    test("member summaries carry the member's folder (#52)", () => {
        const inBuch = loadedDeckOf("# A\namo - lieben\n", SLUG_A, {
            folders: ["#drafts", "Buch"],
        });
        const withoutFolder = loadedDeckOf("# B\nhello - hallo\n", SLUG_B, { folders: [] });
        // A tag-only deck cannot be a member (the facade filters it
        // upstream) — the compile still defends with »Eigene«.
        const tagOnly = loadedDeckOf("# C\namo - lieben\n", SLUG_A, { folders: ["#tags"] });
        const set = compileLoadedSet(setRecordOf([SLUG_A, SLUG_B, SLUG_A]), [
            inBuch,
            withoutFolder,
            tagOnly,
        ]);
        // Special folders never win; the fallback is FOLDER_DEFAULT.
        expect(set.decks.map((deck) => deck.folder)).toEqual([
            "Buch",
            FOLDER_DEFAULT,
            FOLDER_DEFAULT,
        ]);
    });
});

/** A picker row with the given slug + folder; stats are irrelevant here. */
function pickerRowOf(slug: string, folder: string): SetPickerRow {
    return {
        slug,
        name: slug,
        deckType: "latin",
        folder,
        count: 1,
        learnedCount: 0,
        hasErrors: false,
    };
}

describe("groupRowsByFolder — the picker's folder groups (#49)", () => {
    test("groups by folder key, locale-sorted; within-group order is preserved", () => {
        const rows = [
            pickerRowOf("b1", "Buch"),
            pickerRowOf("a1", "Aktion"),
            pickerRowOf("b2", "Buch"),
            pickerRowOf("a2", "Aktion"),
        ];
        const groups = groupRowsByFolder(rows);
        expect(groups.map((g) => g.folder)).toEqual(["Aktion", "Buch"]);
        // The facade's newest-first order survives the grouping.
        expect(groups[0]!.rows.map((r) => r.slug)).toEqual(["a1", "a2"]);
        expect(groups[1]!.rows.map((r) => r.slug)).toEqual(["b1", "b2"]);
    });

    test("folder keys sort locale-aware, not by code point (home parity)", () => {
        // Code points would put "Zoo" (Z = 90) before "abc" (a = 97).
        const groups = groupRowsByFolder([pickerRowOf("z", "Zoo"), pickerRowOf("a", "abc")]);
        expect(groups.map((g) => g.folder)).toEqual(["abc", "Zoo"]);
    });

    test("an empty folder label never becomes a heading — »Eigene« takes it", () => {
        const groups = groupRowsByFolder([pickerRowOf("a", ""), pickerRowOf("e", FOLDER_DEFAULT)]);
        expect(groups).toHaveLength(1);
        expect(groups[0]!.folder).toBe(FOLDER_DEFAULT);
        expect(groups[0]!.rows.map((r) => r.slug)).toEqual(["a", "e"]);
    });

    test("no rows, no groups", () => {
        expect(groupRowsByFolder([])).toEqual([]);
    });
});

describe("setSectionKey — the set page's collapse keys (#56)", () => {
    test("one synthetic kk-folders key per set and section", () => {
        const slug = makeSlug("0123456789abcdef", "ab12");
        expect(setSectionKey(slug, "members")).toBe(`set:${slug}:members`);
        expect(setSectionKey(slug, "picker")).toBe(`set:${slug}:picker`);
    });

    test("each section and set keys separately — one remembered state each", () => {
        expect(setSectionKey("aaa", "members")).not.toBe(setSectionKey("aaa", "picker"));
        expect(setSectionKey("aaa", "members")).not.toBe(setSectionKey("bbb", "members"));
    });
});
