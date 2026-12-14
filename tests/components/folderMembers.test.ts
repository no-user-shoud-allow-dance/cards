import { describe, expect, test } from "bun:test";
import { DRAFT_FOLDER, FOLDER_DEFAULT, SPECIAL_FOLDERS } from "#lib/core/deck/identity";
import type { Deck } from "#components/model/deckView";
import { folderMembers } from "#components/model/folderMembers";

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
