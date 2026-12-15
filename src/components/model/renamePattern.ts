import { parseDeckTitle, type DeckTitle } from "#lib/core/deck/identity";

/**
 * The bulk-rename pattern of the management page (/manage): what the
 * pattern dialog's four fields mean. Pure model companion of the dialog
 * — the dialog owns the inputs and the preview, this module owns the
 * semantics (`deckGroups.ts` pattern).
 */

/** One rename pattern: prefix and suffix wrap the name, find/replace rewrites it. */
export interface RenamePattern {
    /** Prepended to the current name. */
    prefix?: string;
    /** Appended to the current name. */
    suffix?: string;
    /** Substring whose every occurrence is replaced; empty means no replacement. */
    find?: string;
    /** The replacement text for every `find` occurrence. */
    replace?: string;
}

/**
 * Applies one rename pattern to a deck name: prefix, then suffix, then
 * find/replace-all — the result is validated and normalized through
 * `parseDeckTitle` (trim, collapse, non-empty, ≤ 100). A result that
 * empties or over-lengthens the name throws the title `NscError`; the
 * dialog's preview marks those rows and blocks the apply (#61 D4 —
 * nothing half-applied).
 */
export function applyRenamePattern(name: string, pattern: RenamePattern): DeckTitle {
    let next = name;
    if (pattern.prefix) next = pattern.prefix + next;
    if (pattern.suffix) next += pattern.suffix;
    if (pattern.find) next = next.split(pattern.find).join(pattern.replace ?? "");
    return parseDeckTitle(next);
}
