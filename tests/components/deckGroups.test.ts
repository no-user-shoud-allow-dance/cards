import { describe, expect, test } from "bun:test";
import { DRAFT_FOLDER, FOLDER_DEFAULT, SPECIAL_FOLDERS } from "#lib/core/deck/identity";
import type { Deck } from "#components/model/deckView";
import { groupDecksByFolder } from "#components/model/deckGroups";

/** Minimal compiled-deck fixture — only the fields the grouping reads. */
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

// The deck library's grouping (home, the batch rename page and the bulk
// management page): folder groups with the »Eigene« fallback, the fixed
// drafts and archive groups, and both sort orders.
describe("groupDecksByFolder", () => {
    test("decks group under their first simple folder, special tags do not become folders", () => {
        const groups = groupDecksByFolder([
            deck({ slug: "a", folders: ["Latein", SPECIAL_FOLDERS.pinned] }),
            deck({ slug: "b", folders: ["Griechisch"] }),
        ]);
        expect(groups.folders.map((g) => g.folder)).toEqual(["Griechisch", "Latein"]);
        expect(groups.folders[0]?.decks.map((d) => d.slug)).toEqual(["b"]);
        expect(groups.folders[1]?.decks.map((d) => d.slug)).toEqual(["a"]);
    });

    test("decks without a simple folder are »Eigene« members", () => {
        const groups = groupDecksByFolder([
            deck({ slug: "a", folders: [SPECIAL_FOLDERS.pinned] }),
            deck({ slug: "b", folders: [String(FOLDER_DEFAULT)] }),
        ]);
        expect(groups.folders.map((g) => g.folder)).toEqual([FOLDER_DEFAULT]);
        expect(groups.folders[0]?.decks.map((d) => d.slug)).toEqual(["a", "b"]);
    });

    test("folder groups sort locale-style, rows newest first", () => {
        const groups = groupDecksByFolder([
            deck({ slug: "zeta-old", folders: ["zeta"], createdAt: 100 }),
            deck({ slug: "beta-mid", folders: ["beta"], createdAt: 150 }),
            deck({ slug: "zeta-new", folders: ["zeta"], createdAt: 200 }),
        ]);
        expect(groups.folders.map((g) => g.folder)).toEqual(["beta", "zeta"]);
        expect(groups.folders[1]?.decks.map((d) => d.slug)).toEqual(["zeta-new", "zeta-old"]);
    });

    test("drafts form their own group, never a folder", () => {
        const groups = groupDecksByFolder([
            deck({ slug: "d", folders: [DRAFT_FOLDER, "Latein"], createdAt: 200 }),
            deck({ slug: "a", folders: ["Latein"], createdAt: 100 }),
        ]);
        expect(groups.drafts.map((d) => d.slug)).toEqual(["d"]);
        expect(groups.folders.map((g) => g.folder)).toEqual(["Latein"]);
        expect(groups.folders[0]?.decks.map((d) => d.slug)).toEqual(["a"]);
    });

    test("archived decks form their own group, never a folder", () => {
        const groups = groupDecksByFolder([
            deck({ slug: "r", folders: [SPECIAL_FOLDERS.archive, "Latein"] }),
            deck({ slug: "a", folders: ["Latein"] }),
        ]);
        expect(groups.archived.map((d) => d.slug)).toEqual(["r"]);
        expect(groups.folders[0]?.decks.map((d) => d.slug)).toEqual(["a"]);
    });

    test("archive rows sort newest first, archived flag set", () => {
        const groups = groupDecksByFolder([
            deck({ slug: "r-old", folders: [SPECIAL_FOLDERS.archive], createdAt: 100 }),
            deck({ slug: "r-new", folders: [SPECIAL_FOLDERS.archive, "Latein"], createdAt: 200 }),
        ]);
        expect(groups.archived.map((d) => d.slug)).toEqual(["r-new", "r-old"]);
        expect(groups.archived.every((d) => d.archived === true)).toBe(true);
    });

    test("a mixed library groups into folders, drafts and the archive", () => {
        const groups = groupDecksByFolder([
            deck({ slug: "f", folders: ["Latein"], createdAt: 300 }),
            deck({ slug: "d", folders: [DRAFT_FOLDER], createdAt: 200 }),
            deck({ slug: "r", folders: [SPECIAL_FOLDERS.archive], createdAt: 100 }),
        ]);
        expect(groups.folders.map((g) => g.folder)).toEqual(["Latein"]);
        expect(groups.folders[0]?.decks.map((d) => d.slug)).toEqual(["f"]);
        expect(groups.drafts.map((d) => d.slug)).toEqual(["d"]);
        expect(groups.archived.map((d) => d.slug)).toEqual(["r"]);
    });

    test("rows carry the grid fields, flags included", () => {
        const groups = groupDecksByFolder([
            deck({
                slug: "a",
                folders: ["Latein", SPECIAL_FOLDERS.pinned, SPECIAL_FOLDERS.excludeFromContinue],
                name: "Cicero",
                count: 42,
                deckType: "latin",
            }),
            deck({ slug: "d", folders: [DRAFT_FOLDER] }),
        ]);
        expect(groups.folders[0]?.decks[0]).toEqual({
            slug: "a",
            name: "Cicero",
            count: 42,
            deckType: "latin",
            pinned: true,
            excluded: true,
            draft: false,
            archived: false,
        });
        expect(groups.drafts[0]?.draft).toBe(true);
    });

    test("an empty library groups into nothing", () => {
        expect(groupDecksByFolder([])).toEqual({ folders: [], drafts: [], archived: [] });
    });
});
