/**
 * Shared helpers for the study sessions (cram + overview) and the
 * learning-time tracking: keyboard-target guards, the click-time
 * selection guard, the layout-independent grading matcher, and the
 * action-key detection used to reset the inactivity pause.
 */

/** True when the event target is an editable element — typing must not be intercepted. */
export function isEditableTarget(target: EventTarget | null): boolean {
    return (
        // The null check short-circuits the DOM global — bun tests have no DOM.
        target !== null &&
        target instanceof HTMLElement &&
        target.closest("input, textarea, select, [contenteditable='true']") !== null
    );
}

/** True when the event target is a button or link — native activation must win. */
export function isOnControl(target: EventTarget | null): boolean {
    return (
        // The null check short-circuits the DOM global — bun tests have no DOM.
        target !== null && target instanceof HTMLElement && target.closest("button, a") !== null
    );
}

/** Minimal structural view of a DOM `Selection` — real selections satisfy it. */
export interface SelectionLike {
    readonly isCollapsed: boolean;
}

/**
 * True when a text selection is active (drag-select or double-click
 * word select): the card click must then be a no-op, not a flip.
 */
export function nonCollapsedSelection(selection: SelectionLike | null): boolean {
    return selection !== null && !selection.isCollapsed;
}

/** Minimal structural view of a keydown's key data: the labeled key
 * (`key`) and the physical key position (`code`). Real `KeyboardEvent`s
 * satisfy it; tests build fakes.
 */
export interface KeyDataLike {
    readonly key: string;
    readonly code: string;
}

/** A keydown trimmed to what the study sessions' key handling reads —
 * the key data plus the target. Real `KeyboardEvent`s satisfy it; tests
 * build fakes (bun has no DOM).
 */
export interface KeyEventLike extends KeyDataLike {
    readonly target: EventTarget | null;
}

/**
 * The grading command a keydown carries, or `null` when it is none:
 * `wrong` fires on the physical W position (`KeyW`) or the labeled key
 * "w", `right` on `KeyR` / "r". The dual match — position and label —
 * keeps the grading shortcuts working on every keyboard layout: the
 * physical key serves the muscle memory on remapped layouts (AZERTY,
 * Cyrillic), the labeled key keeps the visible `<kbd>W</kbd>` / `<kbd>R</kbd>`
 * hints honest. One rule, shared by the sessions' dispatch and the
 * activity mirror, so the two can never drift apart.
 */
export function gradingKeyOf(event: KeyDataLike): "wrong" | "right" | null {
    const label = event.key.toLowerCase();
    if (event.code === "KeyW" || label === "w") return "wrong";
    if (event.code === "KeyR" || label === "r") return "right";
    return null;
}

/**
 * Mirrors the action keys handled by the study sessions (Space, W, R),
 * so keyboard-driven flips/answers also count as activity for the
 * learning-time tracking.
 */
export function isActionKey(event: KeyEventLike): boolean {
    if (isEditableTarget(event.target)) return false;
    if (event.code === "Space") return !isOnControl(event.target);
    return gradingKeyOf(event) !== null;
}
