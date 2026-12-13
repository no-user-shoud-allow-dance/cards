import type { DeckType } from "#lib/core/deck/document";

/**
 * Typed-answer comparison for the cram typing mode: normalization,
 * Levenshtein grading, and the character-level reveal diff. Pure like the
 * rest of core — the only inputs are strings.
 *
 * This module also owns the per-language diacritic replacement
 * dictionaries (moved here from `components/model/replacements.ts`, which
 * re-exports them — pure mode keeps its import path). The dependency
 * direction forbids core importing components, so the dictionaries had to
 * live here for `normalizeAnswer` to use them.
 */

// Combining Diacritical Marks block (U+0300–U+036F): tonos, breathing
// marks, dialytika, iota subscript, macron, etc.
const COMBINING_MARKS = /[\u0300-\u036f]/g;

/**
 * Builds a replacement dictionary by decomposing each code point in
 * [start, end] via NFD and mapping it to its base letter (combining
 * marks stripped). Only single-code-point bases are included.
 */
function buildDictionary(start: number, end: number): Record<string, string> {
    const dict: Record<string, string> = {};
    for (let code = start; code <= end; code++) {
        const ch = String.fromCodePoint(code);
        const decomposed = ch.normalize("NFD");
        // Multi-code-point decomposition means the character has diacritics.
        if (decomposed.length > 1) {
            const base = decomposed.replace(COMBINING_MARKS, "");
            if (base !== ch && [...base].length === 1) {
                dict[ch] = base;
            }
        }
    }
    return dict;
}

// Greek and Coptic (U+0370–U+03FF) + Greek Extended / polytonic (U+1F00–U+1FFF)
const GREEK_DICT: Record<string, string> = {
    ...buildDictionary(0x0370, 0x03ff),
    ...buildDictionary(0x1f00, 0x1fff),
};

// Latin Extended-A (U+0100–U+017F) — covers macron vowels (ā, ē, ī, ō, ū)
const LATIN_DICT: Record<string, string> = buildDictionary(0x0100, 0x017f);

const DICTIONARIES: Record<DeckType, Record<string, string>> = {
    english: {},
    latin: LATIN_DICT,
    greek: GREEK_DICT,
};

/**
 * Applies the language-specific replacement dictionary to the text,
 * replacing each character that has a diacritic with its base letter.
 */
export function applyReplacements(text: string, deckType: DeckType): string {
    const dict = DICTIONARIES[deckType];
    if (!dict || Object.keys(dict).length === 0) return text;
    return [...text].map((ch) => dict[ch] ?? ch).join("");
}

/**
 * Normalizes a typed or expected answer for comparison: lowercase, then
 * the language's diacritic replacements, then whitespace collapsed to
 * single spaces (multi-line answers compare as one line).
 */
export function normalizeAnswer(text: string, deckType: DeckType): string {
    const replaced = applyReplacements(text.toLowerCase(), deckType);
    return replaced.replace(/\s+/g, " ").trim();
}

/** Levenshtein verdict of a typed answer against the expected one. */
export type TypedVerdict = "correct" | "close" | "wrong";

/**
 * Levenshtein distance, capped at `max`: the true distance when it is
 * `<= max`, otherwise `max + 1` (two-row DP with an early exit once a
 * whole row exceeds `max` — grading only ever asks for the 0/1/≥2 split).
 */
export function distanceCapped(a: string, b: string, max: number): number {
    if (max < 0) return max + 1;
    if (Math.abs(a.length - b.length) > max) return max + 1;

    let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const current: number[] = [i];
        let rowMin = i;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            const distance = Math.min(
                previous[j]! + 1,
                current[j - 1]! + 1,
                previous[j - 1]! + cost
            );
            current.push(distance);
            if (distance < rowMin) rowMin = distance;
        }
        // The row minimum is a lower bound for the final distance.
        if (rowMin > max) return max + 1;
        previous = current;
    }
    const result = previous[b.length]!;
    return result > max ? max + 1 : result;
}

// Answers are single-line vocabulary (≤ ~300 chars); anything beyond this
// skips the DP and compares exact-only (defense against pasted blobs).
const MAX_COMPARE_CHARS = 1000;

/**
 * Grades a typed answer against the expected one, both normalized first:
 * exact match = correct, distance 1 = close (still counts as correct),
 * otherwise (or on an empty input) = wrong.
 */
export function gradeTyped(expected: string, given: string, deckType: DeckType): TypedVerdict {
    const normExpected = normalizeAnswer(expected, deckType);
    const normGiven = normalizeAnswer(given, deckType);
    if (normGiven.length === 0) return "wrong";
    if (normGiven === normExpected) return "correct";
    if (normExpected.length > MAX_COMPARE_CHARS || normGiven.length > MAX_COMPARE_CHARS) {
        return "wrong";
    }
    return distanceCapped(normExpected, normGiven, 1) <= 1 ? "close" : "wrong";
}

/**
 * One character range of the wrong-answer reveal: aligned (`match`) or
 * not (`mismatch`) with what the learner typed. Offsets are UTF-16 code
 * units into the expected answer, so `slice(start, end)` renders them.
 */
export interface DiffSpan {
    kind: "match" | "mismatch";
    start: number;
    end: number;
}

// LCS over longer inputs is a quadratic table with no didactic value.
const MAX_DIFF_CELLS = 250_000;

/** Coalesces a per-character match mask of the expected answer into spans. */
function coalesceSpans(matched: boolean[]): DiffSpan[] {
    const spans: DiffSpan[] = [];
    let index = 0;
    while (index < matched.length) {
        const kind = matched[index] ? "match" : "mismatch";
        let end = index + 1;
        while (end < matched.length && matched[end] === matched[index]) end++;
        spans.push({ kind, start: index, end });
        index = end;
    }
    return spans;
}

/** Marks each expected character matched by an LCS walk over the tables. */
function lcsMatchMask(expected: string, given: string): boolean[] {
    const width = given.length + 1;
    const lcs = new Uint32Array((expected.length + 1) * width);
    for (let i = expected.length - 1; i >= 0; i--) {
        for (let j = given.length - 1; j >= 0; j--) {
            lcs[i * width + j] =
                expected[i] === given[j]
                    ? lcs[(i + 1) * width + j + 1] + 1
                    : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
        }
    }

    const matched = new Array<boolean>(expected.length).fill(false);
    let i = 0;
    let j = 0;
    while (i < expected.length && j < given.length) {
        if (expected[i] === given[j]) {
            matched[i] = true;
            i++;
            j++;
        } else if (lcs[(i + 1) * width + j] >= lcs[i * width + j + 1]) {
            i++;
        } else {
            j++;
        }
    }
    return matched;
}

/**
 * Character-level diff spans for the wrong-answer reveal, aligned by a
 * simple LCS: every character of the expected answer is marked `match`
 * when the typed string aligns with it, `mismatch` otherwise. The typed
 * string's own characters are not rendered — the reveal shows the
 * expected answer.
 */
export function diffSpans(expected: string, given: string): DiffSpan[] {
    if (expected.length === 0) return [];
    if (expected.length * given.length > MAX_DIFF_CELLS) {
        return [{ kind: "mismatch", start: 0, end: expected.length }];
    }
    return coalesceSpans(lcsMatchMask(expected, given));
}
