import { describe, expect, test } from "bun:test";
import { nonCollapsedSelection } from "#components/model/studyActions";

/**
 * The click-time selection guard of the study card (bug #64): only a
 * non-collapsed selection (drag or double-click) suppresses the flip.
 * Real `Selection`s satisfy the structural view; tests build fakes.
 */
describe("nonCollapsedSelection", () => {
    test("no selection at all is not a text selection", () => {
        expect(nonCollapsedSelection(null)).toBe(false);
    });

    test("a collapsed selection (the caret a plain click leaves) flips", () => {
        expect(nonCollapsedSelection({ isCollapsed: true })).toBe(false);
    });

    test("a non-collapsed selection (drag or double-click) must not flip", () => {
        expect(nonCollapsedSelection({ isCollapsed: false })).toBe(true);
    });
});
