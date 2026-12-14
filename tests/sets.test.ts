import { describe, expect, test } from "bun:test";
import { normalizeSetRecords, type SetRecord } from "#lib/repositories/setsRepository";
import { parseDeckTitle } from "#lib/core/deck/identity";
import { makeEpochMs } from "#lib/core/primitives";
import { compileLoadedSet, toSetListItem } from "#components/model/setView";

// Slugs of the existing shape: 16 hex chars + "-" + 4 base36 chars.
const SLUG_A = "0123456789abcdef-ab12";
const SLUG_B = "0123456789abcdef-cd34";
const SLUG_C = "ffffffffffffffff-ef56";

describe("normalizeSetRecords", () => {
    test("valid entries survive with order and pick order kept", () => {
        const out = normalizeSetRecords([
            { slug: SLUG_A, name: "Buch: Lektion 1", deckSlugs: [SLUG_B, SLUG_C], createdAt: 123 },
            { slug: SLUG_B, name: "  Mein   Set ", deckSlugs: [], createdAt: 456 },
        ]);
        expect(out).toEqual([
            { slug: SLUG_A, name: "Buch: Lektion 1", deckSlugs: [SLUG_B, SLUG_C], createdAt: 123 },
            // The name is parsed like a deck title: trimmed, collapsed.
            { slug: SLUG_B, name: "Mein Set", deckSlugs: [], createdAt: 456 },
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
        expect(out).toEqual([{ slug: SLUG_A, name: "First", deckSlugs: [], createdAt: 1 }]);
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
            { slug: SLUG_A, name: "S", deckSlugs: [SLUG_B, SLUG_C], createdAt: 1 },
        ]);
    });

    test("non-array input yields the empty list (no sets)", () => {
        expect(normalizeSetRecords(undefined)).toEqual([]);
        expect(normalizeSetRecords(null)).toEqual([]);
        expect(normalizeSetRecords({ slug: SLUG_A })).toEqual([]);
        expect(normalizeSetRecords("kk-sets")).toEqual([]);
    });
});

describe("toSetListItem (the facade's home-section mapping, #37)", () => {
    const record: SetRecord = {
        slug: SLUG_A as SetRecord["slug"],
        name: parseDeckTitle("Mein Set"),
        deckSlugs: [],
        createdAt: makeEpochMs(1234),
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
