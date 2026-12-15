import { describe, expect, test } from "bun:test";
import type { DeckInfo } from "#components/model/folderMembers";
import {
    carriesDeckDrag,
    DECK_DRAG_MIME,
    draggedSlugOf,
    isSameFolderDrop,
    normalizePrechecked,
    setDropPair,
} from "#components/model/homeDnd";

/** Minimal member row — only the fields the drop resolutions read. */
function row(slug: string): DeckInfo {
    return {
        slug,
        name: slug,
        count: 1,
        deckType: "english",
        pinned: false,
        excluded: false,
        draft: false,
    };
}

describe("carriesDeckDrag", () => {
    test("recognizes the deck token in protected-mode types", () => {
        expect(carriesDeckDrag([DECK_DRAG_MIME, "text/plain"])).toBe(true);
    });

    test("ignores drags without the token", () => {
        expect(carriesDeckDrag(["text/plain", "text/uri-list"])).toBe(false);
        expect(carriesDeckDrag([])).toBe(false);
    });
});

describe("draggedSlugOf", () => {
    test("reads the slug from the drop payload", () => {
        const payload = {
            getData: (format: string) => (format === DECK_DRAG_MIME ? "first-draft " : ""),
        };
        expect(draggedSlugOf(payload)).toBe("first-draft");
    });

    test("null for no token, empty or blank payload, null transfer", () => {
        expect(draggedSlugOf({ getData: () => "" })).toBeNull();
        expect(draggedSlugOf({ getData: () => "   " })).toBeNull();
        expect(draggedSlugOf(null)).toBeNull();
    });
});

describe("isSameFolderDrop (D6: own-folder no-op)", () => {
    const rows = [row("a"), row("b")];

    test("a member row is the deck's own section — a no-op", () => {
        expect(isSameFolderDrop("b", rows)).toBe(true);
    });

    test("a foreign deck moves", () => {
        expect(isSameFolderDrop("c", rows)).toBe(false);
    });
});

describe("setDropPair (D6: self no-op)", () => {
    test("the pair prechecks the dialog, dragged deck first", () => {
        expect(setDropPair("a", "b")).toEqual(["a", "b"]);
        expect(setDropPair("b", "a")).toEqual(["b", "a"]);
    });

    test("dropping a deck onto itself opens nothing", () => {
        expect(setDropPair("a", "a")).toBeNull();
    });
});

describe("normalizePrechecked (the open-state's request shape)", () => {
    test("empty opens carry the empty shape", () => {
        expect(normalizePrechecked([])).toEqual([]);
    });

    test("duplicates keep their first pick, blanks drop", () => {
        expect(normalizePrechecked(["a", "b", "a"])).toEqual(["a", "b"]);
        expect(normalizePrechecked([" ", "", "a"])).toEqual(["a"]);
    });
});
