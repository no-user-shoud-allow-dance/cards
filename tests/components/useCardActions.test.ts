import { describe, expect, mock, test } from "bun:test";
import { cardIdFromString } from "#lib/core/deck/ids";
import type { FlashCard } from "#components/model/deckView";
import type { PreventableKeyEvent, StudyKeymap } from "#components/composables/useCardActions";

/**
 * The shared keydown surface end-to-end with the grading keys (#57):
 * synthetic `{key, code}` events stand in for real `KeyboardEvent`s —
 * the structural view keeps the test DOM-free (bun has no DOM, the
 * null target passes the guards). The keymap handlers record their
 * calls, so each test pins the dispatch and its `preventDefault`.
 *
 * The composable statically imports the `decks` facade (its moon seam),
 * a runes module — the mock below must be registered before that
 * import resolves, so the composable loads through the dynamic import
 * (the setsFacade test pattern); the keydown surface never touches
 * the facade anyway.
 */
mock.module("#components/model/decks.svelte", () => ({ decks: {} }));

const { handleStudyKeydown } = await import("#components/composables/useCardActions");

/** One bare card — the surface only checks that a current card exists. */
function cardOf(): FlashCard {
    return {
        id: "deck/1",
        cardId: cardIdFromString("0000000000000001"),
        deckSlug: "deck",
        pureModeEnabled: false,
        reverseEnabled: false,
        front: "front",
        back: "back",
        tags: [],
        hidden: false,
        state: null,
    };
}

/** A synthetic session keydown: `{key, code}` shape on a null target,
 * with a `preventDefault` spy.
 */
function keydown(key: string, code: string) {
    let prevented = false;
    const event: PreventableKeyEvent = {
        key,
        code,
        target: null,
        preventDefault: () => {
            prevented = true;
        },
    };
    return { event, wasPrevented: () => prevented };
}

/** A full keymap with recording actions — every handler notes its name. */
function keymapOf(revealed = true) {
    const calls: string[] = [];
    const record = (name: string) => () => calls.push(name);
    const keymap: StudyKeymap = {
        currentCard: cardOf(),
        revealed,
        space: record("space"),
        arrowRight: record("arrowRight"),
        wrong: record("wrong"),
        right: record("right"),
    };
    return { keymap, calls };
}

describe("handleStudyKeydown (grading dispatch, layout-independent #57)", () => {
    test("QWERTZ: labeled w/r grade wrong/right and prevent the default", () => {
        const { keymap, calls } = keymapOf();

        const w = keydown("w", "KeyW");
        handleStudyKeydown(w.event, keymap);
        expect(calls).toEqual(["wrong"]);
        expect(w.wasPrevented()).toBe(true);

        const r = keydown("r", "KeyR");
        handleStudyKeydown(r.event, keymap);
        expect(calls).toEqual(["wrong", "right"]);
        expect(r.wasPrevented()).toBe(true);
    });

    test("AZERTY: the key at the W position (labeled z) grades wrong", () => {
        const { keymap, calls } = keymapOf();
        const z = keydown("z", "KeyW");
        handleStudyKeydown(z.event, keymap);
        expect(calls).toEqual(["wrong"]);
        expect(z.wasPrevented()).toBe(true);
    });

    test("AZERTY: the W-labeled key (at position KeyZ) grades wrong", () => {
        const { keymap, calls } = keymapOf();
        const w = keydown("w", "KeyZ");
        handleStudyKeydown(w.event, keymap);
        expect(calls).toEqual(["wrong"]);
        expect(w.wasPrevented()).toBe(true);
    });

    test("Cyrillic: the W position grades wrong (label ц)", () => {
        const { keymap, calls } = keymapOf();
        const cyrillic = keydown("ц", "KeyW");
        handleStudyKeydown(cyrillic.event, keymap);
        expect(calls).toEqual(["wrong"]);
        expect(cyrillic.wasPrevented()).toBe(true);
    });

    test("Dvorak: the R position (labeled p) and the R-labeled key grade right", () => {
        const { keymap, calls } = keymapOf();

        const p = keydown("p", "KeyR");
        handleStudyKeydown(p.event, keymap);
        expect(calls).toEqual(["right"]);
        expect(p.wasPrevented()).toBe(true);

        const r = keydown("r", "KeyI");
        handleStudyKeydown(r.event, keymap);
        expect(calls).toEqual(["right", "right"]);
        expect(r.wasPrevented()).toBe(true);
    });

    test("Shift: uppercase labels still grade", () => {
        const { keymap, calls } = keymapOf();
        const shift = keydown("W", "KeyW");
        handleStudyKeydown(shift.event, keymap);
        expect(calls).toEqual(["wrong"]);
        expect(shift.wasPrevented()).toBe(true);
    });

    test("unrelated letters fire nothing and prevent nothing", () => {
        const { keymap, calls } = keymapOf();
        const x = keydown("x", "KeyX");
        handleStudyKeydown(x.event, keymap);
        expect(calls).toEqual([]);
        expect(x.wasPrevented()).toBe(false);
    });
});

describe("handleStudyKeydown (gating order unchanged)", () => {
    test("Space flips and prevents the page scroll", () => {
        const { keymap, calls } = keymapOf();
        const space = keydown(" ", "Space");
        handleStudyKeydown(space.event, keymap);
        expect(calls).toEqual(["space"]);
        expect(space.wasPrevented()).toBe(true);
    });

    test("ArrowRight fires the overview navigation", () => {
        const { keymap, calls } = keymapOf();
        const right = keydown("ArrowRight", "ArrowRight");
        handleStudyKeydown(right.event, keymap);
        expect(calls).toEqual(["arrowRight"]);
        expect(right.wasPrevented()).toBe(true);
    });

    test("without a current card nothing fires", () => {
        const { keymap, calls } = keymapOf();
        keymap.currentCard = null;
        const w = keydown("w", "KeyW");
        handleStudyKeydown(w.event, keymap);
        expect(calls).toEqual([]);
        expect(w.wasPrevented()).toBe(false);
    });

    test("a hidden (unrevealed) card ignores the grading keys", () => {
        const { keymap, calls } = keymapOf(false);
        const w = keydown("w", "KeyW");
        handleStudyKeydown(w.event, keymap);
        expect(calls).toEqual([]);
        expect(w.wasPrevented()).toBe(false);
    });

    test("a grading key without its handler is ignored (the overview keymap)", () => {
        const calls: string[] = [];
        const w = keydown("w", "KeyW");
        handleStudyKeydown(w.event, {
            currentCard: cardOf(),
            space: () => calls.push("space"),
        });
        expect(calls).toEqual([]);
        expect(w.wasPrevented()).toBe(false);
    });
});
