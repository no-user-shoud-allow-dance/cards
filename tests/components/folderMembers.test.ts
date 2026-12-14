import { describe, expect, test } from "bun:test";
import { DRAFT_FOLDER, FOLDER_DEFAULT, SPECIAL_FOLDERS } from "#lib/core/deck/identity";
import type { Deck } from "#components/model/deckView";
import {
    folderMembers,
    specialFolderKeyOf,
    specialFolderMembers,
} from "#components/model/folderMembers";

/** Minimal compiled-deck fixture — only the fields the derivation reads. */
function deck(overrides: Partial<Deck> & Pick<Deck, "slug" | "folders">): Deck {
    return {
        name: overrides.slug,
        deckType: "english",
        contentHash: "hash-" + overrides.slug,
        createdAt: 1_000,
        count: 5,
        ...overrides,
    };
}

// The folder page's member derivation: exact-name match, draft
// exclusion, newest-first order and the »Eigene« fallback.
describe("folderMembers", () => {
    test("exact-name match — no substring or case folding", () => {
        const decks = [
            deck({ slug: "a", folders: ["Latein"] }),
            deck({ slug: "b", folders: ["Latein 2"] }),
            deck({ slug: "c", folders: ["latein"] }),
        ];
        expect(folderMembers(decks, "Latein").map((d) => d.slug)).toEqual(["a"]);
    });

    test("drafts are excluded, even when they carry a simple folder", () => {
        const decks = [
            deck({ slug: "a", folders: ["Latein"] }),
            deck({ slug: "b", folders: ["Latein", DRAFT_FOLDER] }),
            deck({ slug: "c", folders: [DRAFT_FOLDER] }),
        ];
        expect(folderMembers(decks, "Latein").map((d) => d.slug)).toEqual(["a"]);
    });

    test("newest first (createdAt descending)", () => {
        const decks = [
            deck({ slug: "old", folders: ["L"], createdAt: 100 }),
            deck({ slug: "new", folders: ["L"], createdAt: 200 }),
            deck({ slug: "mid", folders: ["L"], createdAt: 150 }),
        ];
        expect(folderMembers(decks, "L").map((d) => d.slug)).toEqual(["new", "mid", "old"]);
    });

    test("unknown folder names are empty folders", () => {
        expect(folderMembers([deck({ slug: "a", folders: ["Latein"] })], "Griechisch")).toEqual([]);
    });

    test("decks without a simple folder are »Eigene« members", () => {
        const decks = [
            deck({ slug: "a", folders: [SPECIAL_FOLDERS.pinned] }),
            deck({ slug: "b", folders: [FOLDER_DEFAULT] }),
        ];
        expect(folderMembers(decks, "Eigene").map((d) => d.slug)).toEqual(["a", "b"]);
    });

    test("rows carry the grid fields: name, count, type, pinned, excluded", () => {
        const decks = [
            deck({
                slug: "a",
                name: "Vokabeln",
                count: 12,
                deckType: "latin",
                folders: ["Latein", SPECIAL_FOLDERS.pinned, SPECIAL_FOLDERS.excludeFromContinue],
            }),
        ];
        expect(folderMembers(decks, "Latein")).toEqual([
            {
                slug: "a",
                name: "Vokabeln",
                count: 12,
                deckType: "latin",
                pinned: true,
                excluded: true,
                draft: false,
                archived: false,
            },
        ]);
    });
});

// The special pages' key whitelist and member derivations: the two
// sections exist, everything else is the empty state.
describe("specialFolderKeyOf", () => {
    test("the two special sections parse, everything else is null", () => {
        expect(specialFolderKeyOf("drafts")).toBe("drafts");
        expect(specialFolderKeyOf("archive")).toBe("archive");
        expect(specialFolderKeyOf("x")).toBeNull();
        expect(specialFolderKeyOf("Entwürfe")).toBeNull();
        expect(specialFolderKeyOf("#drafts")).toBeNull();
        expect(specialFolderKeyOf("")).toBeNull();
    });
});

describe("specialFolderMembers", () => {
    test("drafts: only #drafts decks, newest first, rows flagged draft", () => {
        const decks = [
            deck({ slug: "old", folders: [DRAFT_FOLDER], createdAt: 100 }),
            deck({ slug: "new", folders: [DRAFT_FOLDER], createdAt: 200 }),
            deck({ slug: "saved", folders: ["Latein"] }),
            deck({ slug: "archived", folders: [SPECIAL_FOLDERS.archive] }),
        ];
        const rows = specialFolderMembers(decks, "drafts");
        expect(rows.map((d) => d.slug)).toEqual(["new", "old"]);
        expect(rows.every((d) => d.draft)).toBe(true);
    });

    test("archive: only #archive decks, newest first, rows flagged archived", () => {
        const decks = [
            deck({ slug: "old", folders: [SPECIAL_FOLDERS.archive], createdAt: 100 }),
            deck({ slug: "new", folders: [SPECIAL_FOLDERS.archive], createdAt: 200 }),
            deck({ slug: "saved", folders: ["Latein"] }),
            deck({ slug: "draft", folders: [DRAFT_FOLDER] }),
        ];
        const rows = specialFolderMembers(decks, "archive");
        expect(rows.map((d) => d.slug)).toEqual(["new", "old"]);
        expect(rows.every((d) => d.archived)).toBe(true);
    });

    test("empty sections stay empty — no fallback, no members of the other kind", () => {
        expect(specialFolderMembers([], "drafts")).toEqual([]);
        expect(
            specialFolderMembers([deck({ slug: "a", folders: [FOLDER_DEFAULT] })], "archive")
        ).toEqual([]);
    });
});
