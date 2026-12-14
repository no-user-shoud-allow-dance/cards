import { describe, expect, test } from "bun:test";
import {
    gradingKeyOf,
    isActionKey,
    nonCollapsedSelection,
    type KeyEventLike,
} from "#components/model/studyActions";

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

/**
 * The grading matcher (#57): wrong fires on the physical W position or
 * the labeled "w" key, right on KeyR / "r" — so the grading shortcuts
 * survive every keyboard layout (position match) while the visible
 * W/R hints stay honest (label match). The synthetic events carry the
 * `{key, code}` shapes real layouts produce.
 */
describe("gradingKeyOf", () => {
    test("QWERTZ: labeled keys grade wrong and right", () => {
        expect(gradingKeyOf({ key: "w", code: "KeyW" })).toBe("wrong");
        expect(gradingKeyOf({ key: "r", code: "KeyR" })).toBe("right");
    });

    test("AZERTY: the key at the W position (labeled z) grades wrong", () => {
        expect(gradingKeyOf({ key: "z", code: "KeyW" })).toBe("wrong");
    });

    test("AZERTY: the W-labeled key (at position KeyZ) grades wrong", () => {
        expect(gradingKeyOf({ key: "w", code: "KeyZ" })).toBe("wrong");
    });

    test("Cyrillic: the W position grades wrong (no Latin label exists)", () => {
        expect(gradingKeyOf({ key: "ц", code: "KeyW" })).toBe("wrong");
    });

    test("Dvorak: the R position (labeled p) grades right", () => {
        expect(gradingKeyOf({ key: "p", code: "KeyR" })).toBe("right");
    });

    test("Dvorak: the R-labeled key (at position KeyI) grades right", () => {
        expect(gradingKeyOf({ key: "r", code: "KeyI" })).toBe("right");
    });

    test("Shift/CapsLock: uppercase labels lowercase into the match", () => {
        expect(gradingKeyOf({ key: "W", code: "KeyW" })).toBe("wrong");
        expect(gradingKeyOf({ key: "R", code: "KeyR" })).toBe("right");
    });

    test("unrelated letters carry no grading", () => {
        expect(gradingKeyOf({ key: "x", code: "KeyX" })).toBe(null);
        expect(gradingKeyOf({ key: "q", code: "KeyQ" })).toBe(null);
    });

    test("Space is not a grading key", () => {
        expect(gradingKeyOf({ key: " ", code: "Space" })).toBe(null);
    });
});

/** A synthetic keydown for the action-key mirror: `{key, code}` plus a
 * null target — the shape the structural view reads; the null target
 * passes the DOM guards without a DOM (bun tests have none).
 */
function actionKeyEvent(key: string, code: string): KeyEventLike {
    return { key, code, target: null };
}

/** The activity mirror must answer the same set the sessions dispatch. */
describe("isActionKey", () => {
    test("every grading keydown counts as activity — on every layout", () => {
        expect(isActionKey(actionKeyEvent("w", "KeyW"))).toBe(true); // QWERTZ label
        expect(isActionKey(actionKeyEvent("z", "KeyW"))).toBe(true); // AZERTY position
        expect(isActionKey(actionKeyEvent("w", "KeyZ"))).toBe(true); // AZERTY label
        expect(isActionKey(actionKeyEvent("ц", "KeyW"))).toBe(true); // Cyrillic position
        expect(isActionKey(actionKeyEvent("W", "KeyW"))).toBe(true); // Shift
        expect(isActionKey(actionKeyEvent("r", "KeyR"))).toBe(true); // right, QWERTZ
        expect(isActionKey(actionKeyEvent("p", "KeyR"))).toBe(true); // right, Dvorak position
        expect(isActionKey(actionKeyEvent("r", "KeyI"))).toBe(true); // right, Dvorak label
    });

    test("unrelated letters are no activity", () => {
        expect(isActionKey(actionKeyEvent("x", "KeyX"))).toBe(false);
        expect(isActionKey(actionKeyEvent("q", "KeyQ"))).toBe(false);
    });

    test("Space counts as activity (no control targeted)", () => {
        expect(isActionKey(actionKeyEvent(" ", "Space"))).toBe(true);
    });
});
