import { describe, expect, test } from "bun:test";
import { makeEpochMs } from "#lib/core/primitives";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import {
    DRAFT_FOLDER,
    makeSlug,
    parseDeckTitle,
    SPECIAL_FOLDERS,
    type Slug,
} from "#lib/core/deck/identity";
import { normalizeSetRecords, type SetRecord } from "#lib/repositories/setsRepository";
import { entryToLoadedDeck, type LoadedDeck } from "#components/model/deckView";
import {
    compileLoadedSet,
    isLoadedSet,
    memberWriteTargets,
    toSetListItem,
} from "#components/model/setView";

// Slugs of the existing shape: 16 hex chars + "-" + 4 base36 chars.
const SLUG_A = makeSlug("0123456789abcdef", "ab12");
const SLUG_B = makeSlug("0123456789abcdef", "cd34");
const SLUG_C = makeSlug("ffffffffffffffff", "ef56");

describe("normalizeSetRecords", () => {
    test("valid entries survive with order and pick order kept", () => {
        const out = normalizeSetRecords([
            { slug: SLUG_A, name: "Buch: Lektion 1", deckSlugs: [SLUG_B, SLUG_C], createdAt: 123 },
            { slug: SLUG_B, name: "  Mein   Set ", deckSlugs: [], createdAt: 456 },
        ]);
        expect(out).toEqual([
            {
                slug: SLUG_A,
                name: "Buch: Lektion 1",
                deckSlugs: [SLUG_B, SLUG_C],
                createdAt: 123,
                // A missing updatedAt (records from before the sync field)
                // defaults to createdAt.
                updatedAt: 123,
            },
            // The name is parsed like a deck title: trimmed, collapsed.
            { slug: SLUG_B, name: "Mein Set", deckSlugs: [], createdAt: 456, updatedAt: 456 },
        ]);
    });

    test("an explicit updatedAt survives; an invalid one drops the entry", () => {
        const out = normalizeSetRecords([
            { slug: SLUG_A, name: "Ok", deckSlugs: [], createdAt: 10, updatedAt: 999 },
            { slug: SLUG_B, name: "Bad", deckSlugs: [], createdAt: 10, updatedAt: -1 },
            { slug: SLUG_C, name: "Bad", deckSlugs: [], createdAt: 10, updatedAt: 1.5 },
            { slug: SLUG_C, name: "Bad", deckSlugs: [], createdAt: 10, updatedAt: "soon" },
        ]);
        expect(out).toEqual([
            { slug: SLUG_A, name: "Ok", deckSlugs: [], createdAt: 10, updatedAt: 999 },
        ]);
    });

    test("invalid, malformed and duplicate entries are dropped", () => {
        const out = normalizeSetRecords([
            null,
            "set",
            { slug: "nope", name: "X", deckSlugs: [], createdAt: 1 },
            { slug: SLUG_A, name: "", deckSlugs: [], createdAt: 1 },
            { slug: SLUG_A, name: 42, deckSlugs: [], createdAt: 1 },
            { slug: SLUG_A, name: "x".repeat(101), deckSlugs: [], createdAt: 1 },
            { slug: SLUG_A, name: "Ok", deckSlugs: "nope", createdAt: 1 },
            { slug: SLUG_A, name: "Ok", deckSlugs: [] },
            { slug: SLUG_A, name: "Ok", deckSlugs: [], createdAt: -1 },
            { slug: SLUG_A, name: "First", deckSlugs: [], createdAt: 1 },
            { slug: SLUG_A, name: "Second", deckSlugs: [], createdAt: 2 },
        ]);
        // Duplicated set slugs keep the first occurrence.
        expect(out).toEqual([
            { slug: SLUG_A, name: "First", deckSlugs: [], createdAt: 1, updatedAt: 1 },
        ]);
    });

    test("invalid deck slugs drop and duplicates dedupe within one entry", () => {
        const out = normalizeSetRecords([
            {
                slug: SLUG_A,
                name: "S",
                deckSlugs: ["bad", SLUG_B, SLUG_B, 5, SLUG_C],
                createdAt: 1,
            },
        ]);
        expect(out).toEqual([
            { slug: SLUG_A, name: "S", deckSlugs: [SLUG_B, SLUG_C], createdAt: 1, updatedAt: 1 },
        ]);
    });

    test("non-array input yields the empty list (no sets)", () => {
        expect(normalizeSetRecords(undefined)).toEqual([]);
        expect(normalizeSetRecords(null)).toEqual([]);
        expect(normalizeSetRecords({ slug: SLUG_A })).toEqual([]);
        expect(normalizeSetRecords("kk-sets")).toEqual([]);
    });
});

// ── The set hero's dispatch seam and learning-write targets ──────────

/** A compiled member deck: parse runs the L1 pipeline, folders as given. */
function loadedDeckOf(markdown: string, slug: Slug, folders: string[] = []): LoadedDeck {
    return entryToLoadedDeck(
        { slug, createdAt: makeEpochMs(0), doc: parse(makeRawMarkdown(markdown)) },
        { errors: [], folders, state: undefined, pureModeDefault: false }
    );
}

/** A stored set record over the given member slugs, in pick order. */
function setRecordOf(deckSlugs: Slug[]): SetRecord {
    return {
        slug: makeSlug("aaaaaaaaaaaaaaaa", "aa11"),
        name: parseDeckTitle("Buch: Lektion 1"),
        deckSlugs,
        createdAt: makeEpochMs(0),
        updatedAt: makeEpochMs(0),
    };
}

/** A deck resolver over a slug → deck map (absent or null = ghost). */
function resolverOf(decks: Record<string, LoadedDeck | null>): (slug: string) => LoadedDeck | null {
    return (slug) => decks[slug] ?? null;
}

describe("isLoadedSet", () => {
    test("separates compiled sets from compiled decks", () => {
        const deck = loadedDeckOf("# A\namo - lieben\n", SLUG_A);
        const set = compileLoadedSet(setRecordOf([SLUG_A]), [deck]);
        expect(isLoadedSet(deck)).toBe(false);
        expect(isLoadedSet(set)).toBe(true);
    });
});

describe("memberWriteTargets", () => {
    test("one write target per member deck, in pick order", () => {
        const deckA = loadedDeckOf("# A\namo - lieben\nportare - tragen\n", SLUG_A);
        const deckB = loadedDeckOf("# B\nhello - hallo\n", SLUG_B);
        const targets = memberWriteTargets(
            setRecordOf([SLUG_A, SLUG_B]),
            resolverOf({ [SLUG_A as string]: deckA, [SLUG_B as string]: deckB })
        );
        expect(targets).toEqual([
            [SLUG_A, deckA.cards.map((card) => card.cardId)],
            [SLUG_B, deckB.cards.map((card) => card.cardId)],
        ]);
    });

    test("ghost and draft members drop out — no write for them", () => {
        const deckA = loadedDeckOf("# A\namo - lieben\n", SLUG_A);
        const ghost = makeSlug("dddddddddddddddd", "dead");
        const draft = loadedDeckOf("# D\nnope - nein\n", SLUG_C, [DRAFT_FOLDER]);
        const targets = memberWriteTargets(
            setRecordOf([SLUG_A, ghost, SLUG_C]),
            resolverOf({ [SLUG_A as string]: deckA, [SLUG_C as string]: draft })
        );
        expect(targets).toEqual([[SLUG_A, deckA.cards.map((card) => card.cardId)]]);
    });

    test("an archived member drops out — unarchiving restores its writes (#50)", () => {
        const deckA = loadedDeckOf("# A\namo - lieben\n", SLUG_A);
        const record = setRecordOf([SLUG_A, SLUG_C]);
        // #archive on the member: the record keeps the slug, the write
        // targets skip the deck (deep archive, membership survives).
        const archived = loadedDeckOf("# D\nnope - nein\n", SLUG_C, [SPECIAL_FOLDERS.archive]);
        expect(
            memberWriteTargets(
                record,
                resolverOf({ [SLUG_A as string]: deckA, [SLUG_C as string]: archived })
            )
        ).toEqual([[SLUG_A, deckA.cards.map((card) => card.cardId)]]);
        // Unarchive (the tag leaves the folder list): the member returns.
        const unarchived = loadedDeckOf("# D\nnope - nein\n", SLUG_C, ["Lektion 1"]);
        expect(
            memberWriteTargets(
                record,
                resolverOf({ [SLUG_A as string]: deckA, [SLUG_C as string]: unarchived })
            )
        ).toEqual([
            [SLUG_A, deckA.cards.map((card) => card.cardId)],
            [SLUG_C, unarchived.cards.map((card) => card.cardId)],
        ]);
    });

    test("unknown slug, empty set and cardless members yield no targets", () => {
        const cardless = loadedDeckOf("# E\n", SLUG_B);
        const resolver = resolverOf({ [SLUG_B as string]: cardless });
        expect(memberWriteTargets(undefined, resolver)).toEqual([]);
        expect(memberWriteTargets(setRecordOf([]), resolver)).toEqual([]);
        expect(memberWriteTargets(setRecordOf([SLUG_B]), resolver)).toEqual([]);
    });
});

describe("toSetListItem (the facade's home-section mapping, #37)", () => {
    const record: SetRecord = {
        slug: SLUG_A as SetRecord["slug"],
        name: parseDeckTitle("Mein Set"),
        deckSlugs: [],
        createdAt: makeEpochMs(1234),
        updatedAt: makeEpochMs(1234),
    };
    // The compiled set the facade would hand over: an empty-member set.
    const set = compileLoadedSet(record, []);

    test("maps the compiled aggregates plus the record's createdAt", () => {
        expect(toSetListItem(record, set)).toEqual({
            slug: SLUG_A,
            name: "Mein Set",
            deckCount: 0,
            cardCount: 0,
            learnedCount: 0,
            totalCount: 0,
            deckType: undefined,
            createdAt: 1234,
        });
    });
});
