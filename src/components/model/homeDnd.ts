import type { DeckInfo } from "#components/model/folderMembers";

/**
 * The home page's deck drag & drop (#63) — the pure parts, the
 * `folderMembers.ts` pattern (runes modules are not bun-testable, so
 * the drag token, both drop resolutions and the dialog-request shape
 * live here as the test surface).
 *
 * HTML5 DnD only (D1): dragstart writes the token, dragover checks it
 * (protected mode exposes `types`, never the data), drop reads it.
 * iOS Safari does not fire these — the deck page's move dialog and
 * `/manage` remain the touch paths.
 */

/** The drag token: the `dataTransfer` MIME carrying the dragged deck's slug. */
export const DECK_DRAG_MIME = "application/x-nsc-deck";

/**
 * Whether a hovering drag carries a deck — dragover's protected-mode
 * check (the payload's types are visible, its data is not).
 */
export function carriesDeckDrag(types: readonly string[]): boolean {
    return types.includes(DECK_DRAG_MIME);
}

/**
 * The dragged deck's slug from a drop payload; null when the drag
 * carries no token. Takes the read capability structurally, so tests
 * need no DOM.
 */
export function draggedSlugOf(
    dataTransfer: { getData: (format: string) => string } | null
): string | null {
    const slug = dataTransfer?.getData(DECK_DRAG_MIME).trim();
    return slug ? slug : null;
}

/**
 * D6's same-folder no-op: a deck dropped onto its own folder section
 * (it is one of the section's member rows) writes nothing — no move,
 * no toast, no auto-expand.
 */
export function isSameFolderDrop(slug: string, rows: readonly DeckInfo[]): boolean {
    return rows.some((row) => row.slug === slug);
}

/**
 * D6's self no-op: a deck dropped onto itself opens nothing; any other
 * pair prechecks the create-set dialog, the dragged deck first.
 */
export function setDropPair(source: string, target: string): string[] | null {
    return source === target ? null : [source, target];
}

/**
 * The create-set dialog's prechecked list: empty slugs drop,
 * duplicates keep their first pick — the open-state's request shape.
 */
export function normalizePrechecked(slugs: readonly string[]): string[] {
    const out: string[] = [];
    for (const slug of slugs) {
        const trimmed = slug.trim();
        if (trimmed && !out.includes(trimmed)) out.push(trimmed);
    }
    return out;
}
