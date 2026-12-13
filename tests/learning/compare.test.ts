import { describe, expect, test } from "bun:test";
import {
    applyReplacements,
    diffSpans,
    distanceCapped,
    gradeTyped,
    normalizeAnswer,
    type DiffSpan,
} from "#lib/core/learning/compare";

// ── applyReplacements (the dictionaries moved here from the ui layer) ──

describe("applyReplacements", () => {
    test("Greek: breathing marks and tonos are stripped", () => {
        expect(applyReplacements("ἀγάπη", "greek")).toBe("αγαπη");
    });

    test("Greek polytonic: iota subscript and dialytika are stripped", () => {
        expect(applyReplacements("ᾠδή", "greek")).toBe("ωδη");
        expect(applyReplacements("αΐ", "greek")).toBe("αι");
    });

    test("Greek base letters stay untouched", () => {
        expect(applyReplacements("αγαπη", "greek")).toBe("αγαπη");
    });

    test("Latin: macrons are stripped, upper- and lowercase", () => {
        expect(applyReplacements("amāre", "latin")).toBe("amare");
        expect(applyReplacements("Ā", "latin")).toBe("A");
    });

    test("English has no dictionary: the text passes through", () => {
        expect(applyReplacements("café", "english")).toBe("café");
    });
});

// ── normalizeAnswer ──────────────────────────────────────────────────

describe("normalizeAnswer", () => {
    test("lowercases before applying the dictionary", () => {
        expect(normalizeAnswer("ἈΓΆΠΗ", "greek")).toBe("αγαπη");
        expect(normalizeAnswer("CĀNAE", "latin")).toBe("canae");
    });

    test("collapses whitespace, newlines included, and trims", () => {
        expect(normalizeAnswer("  Multa   Roma\ninter\tarbores ", "latin")).toBe(
            "multa roma inter arbores"
        );
    });

    test("multi-line answers normalize to single-line", () => {
        expect(normalizeAnswer("amor\nromani", "latin")).toBe("amor romani");
    });

    test("whitespace-only input normalizes to the empty string", () => {
        expect(normalizeAnswer(" \n\t ", "greek")).toBe("");
    });
});

// ── gradeTyped ───────────────────────────────────────────────────────

describe("gradeTyped", () => {
    test("exact match is correct", () => {
        expect(gradeTyped("Haus", "Haus", "english")).toBe("correct");
    });

    test("case and whitespace differences are still exact", () => {
        expect(gradeTyped("Haus", "  HAUS ", "english")).toBe("correct");
    });

    test("Greek diacritics-only input matches exactly", () => {
        expect(gradeTyped("ἀγάπη", "αγαπη", "greek")).toBe("correct");
    });

    test("Latin macrons-only input matches exactly", () => {
        expect(gradeTyped("amāre", "amare", "latin")).toBe("correct");
    });

    test("one substitution, insertion or deletion is close", () => {
        expect(gradeTyped("Haus", "Haue", "english")).toBe("close");
        expect(gradeTyped("Haus", "Hauis", "english")).toBe("close");
        expect(gradeTyped("Haus", "Has", "english")).toBe("close");
    });

    test("a close answer may differ only in diacritics beyond the one typo", () => {
        expect(gradeTyped("ἀγάπη", "αγαπηι", "greek")).toBe("close");
    });

    test("a transposition is distance 2: wrong", () => {
        expect(gradeTyped("Haus", "Huas", "english")).toBe("wrong");
    });

    test("distance 2 is wrong", () => {
        expect(gradeTyped("Haus", "Hausss", "english")).toBe("wrong");
    });

    test("empty input is wrong", () => {
        expect(gradeTyped("Haus", "", "english")).toBe("wrong");
    });

    test("whitespace-only input is wrong", () => {
        expect(gradeTyped("Haus", "  ", "english")).toBe("wrong");
    });
});

// ── distanceCapped ───────────────────────────────────────────────────

describe("distanceCapped", () => {
    test("returns the true distance when it fits the cap", () => {
        expect(distanceCapped("abc", "abc", 2)).toBe(0);
        expect(distanceCapped("abc", "abd", 2)).toBe(1);
        expect(distanceCapped("abc", "ab", 2)).toBe(1);
        expect(distanceCapped("kitten", "sitting", 5)).toBe(3);
    });

    test("capped results report max + 1", () => {
        // True distance is 3; asking with max 2 may only answer "over 2".
        expect(distanceCapped("kitten", "sitting", 2)).toBe(3);
    });

    test("the length difference exits early", () => {
        expect(distanceCapped("ab", "abcdefg", 2)).toBe(3);
        expect(distanceCapped("", "aa", 1)).toBe(2);
    });

    test("a row minimum above max exits early", () => {
        expect(distanceCapped("aaaa", "bbbb", 1)).toBe(2);
    });

    test("max 0 compares for equality only", () => {
        expect(distanceCapped("abc", "abc", 0)).toBe(0);
        expect(distanceCapped("abc", "abd", 0)).toBe(1);
    });
});

// ── diffSpans ────────────────────────────────────────────────────────

describe("diffSpans", () => {
    test("identical strings are one match span", () => {
        expect(diffSpans("Haus", "Haus")).toEqual([{ kind: "match", start: 0, end: 4 }]);
    });

    test("one substitution marks exactly the substituted character", () => {
        expect(diffSpans("Haus", "Haue")).toEqual([
            { kind: "match", start: 0, end: 3 },
            { kind: "mismatch", start: 3, end: 4 },
        ]);
    });

    test("a transposition keeps the aligned characters matched", () => {
        expect(diffSpans("Haus", "Huas")).toEqual([
            { kind: "match", start: 0, end: 1 },
            { kind: "mismatch", start: 1, end: 2 },
            { kind: "match", start: 2, end: 4 },
        ]);
    });

    test("extra typed characters do not mark the expected answer", () => {
        expect(diffSpans("Haus", "Hausx")).toEqual([{ kind: "match", start: 0, end: 4 }]);
    });

    test("an empty typed string marks everything mismatched", () => {
        expect(diffSpans("Haus", "")).toEqual([{ kind: "mismatch", start: 0, end: 4 }]);
    });

    test("an empty expected answer has no spans", () => {
        const spans: DiffSpan[] = diffSpans("", "abc");
        expect(spans).toEqual([]);
    });

    test("adjacent mismatched characters coalesce into one span", () => {
        expect(diffSpans("abc", "xxx")).toEqual([{ kind: "mismatch", start: 0, end: 3 }]);
    });

    test("a diacritic-only difference in the raw strings marks only that character", () => {
        expect(diffSpans("άγαπη", "αγαπη")).toEqual([
            { kind: "mismatch", start: 0, end: 1 },
            { kind: "match", start: 1, end: 5 },
        ]);
    });
});
