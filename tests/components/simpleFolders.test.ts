import { describe, expect, test } from "bun:test";
import { FOLDER_DEFAULT, SPECIAL_FOLDERS } from "#lib/core/deck/identity";
import { deriveSimpleFolders } from "#components/model/simpleFolders";

// The pure core of the decks.simpleFolders facade getter: uniqueness,
// sort order, the always-present default folder and draft exclusion.
describe("deriveSimpleFolders", () => {
    test("unique: decks sharing a folder contribute one entry", () => {
        expect(deriveSimpleFolders([["Latein"], ["Latein", "#pinned"], [FOLDER_DEFAULT]])).toEqual([
            "Eigene",
            "Latein",
        ]);
    });

    test("locale-sorted, with the default folder included", () => {
        expect(deriveSimpleFolders([["zeta"], ["Alpha"], ["beta"]])).toEqual([
            "Alpha",
            "beta",
            "Eigene",
            "zeta",
        ]);
    });

    test("the default folder is present even without any deck", () => {
        expect(deriveSimpleFolders([])).toEqual([FOLDER_DEFAULT]);
    });

    test("drafts are excluded, even when they carry a simple folder", () => {
        expect(deriveSimpleFolders([["Latein"], ["Griechisch", SPECIAL_FOLDERS.drafts]])).toEqual([
            "Eigene",
            "Latein",
        ]);
    });

    test("a deck with only special folders falls back to the default folder", () => {
        expect(deriveSimpleFolders([["#pinned"]])).toEqual([FOLDER_DEFAULT]);
    });
});
