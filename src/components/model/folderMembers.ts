import {
    DRAFT_FOLDER,
    FOLDER_DEFAULT,
    blocksSetMembership,
    firstSimpleFolder,
    SPECIAL_FOLDERS,
} from "#lib/core/deck/identity";
import type { DeckType } from "#lib/core/deck/document";
import type { Deck } from "#components/model/deckView";

/**
 * The folder-page and special-section member derivations and the row
 * shape the shared deck grid renders. Pure companions of the pages'
 * `derived` (runes modules are not bun-testable — this module is the
 * test surface, the `simpleFolders.ts` pattern).
 */

/** One row of the shared deck grid (`DeckGrid`/`FolderSection` input). */
export interface DeckInfo {
    slug: string;
    name: string;
    count: number;
    deckType: DeckType;
    pinned: boolean;
    excluded: boolean;
    draft: boolean;
    /** Deep-archived deck (`#archive`) — rows only appear in the home archive section. */
    archived?: boolean;
}

/**
 * The stored-deck-to-row reduction of the shared deck grid — the one
 * `DeckInfo` constructor (the home grouping and the folder pages both
 * render through it). Draft and archive flags come straight from the
 * special folders.
 */
export function deckInfoOf(deck: Deck): DeckInfo {
    return {
        slug: deck.slug,
        name: deck.name,
        count: deck.count,
        deckType: deck.deckType,
        pinned: deck.folders.includes(SPECIAL_FOLDERS.pinned),
        excluded: deck.folders.includes(SPECIAL_FOLDERS.excludeFromContinue),
        draft: deck.folders.includes(DRAFT_FOLDER),
        archived: deck.folders.includes(SPECIAL_FOLDERS.archive),
    };
}

/** Route key of a special section's page: `s` = special — `/folder/*` stays user simple folders only. */
export type SpecialFolderKey = "drafts" | "archive";

/**
 * Parses a `/sfolder/[key]` param: the two special sections' keys, or
 * null for unknown keys — the special pages render their empty state
 * for those (#47's D7 parity, no 404).
 */
export function specialFolderKeyOf(key: string): SpecialFolderKey | null {
    return key === "drafts" || key === "archive" ? key : null;
}

/**
 * The members of one special section — the special pages' member
 * lists: drafts (`#drafts`) or deep-archived decks (`#archive`), newest
 * first. Rows carry their `draft`/`archived` flag, so the shared grid
 * links drafts to the draft preview and hides the pin in both sections.
 */
export function specialFolderMembers(deckList: readonly Deck[], key: SpecialFolderKey): DeckInfo[] {
    const flag = key === "drafts" ? DRAFT_FOLDER : SPECIAL_FOLDERS.archive;
    return deckList
        .filter((deck) => deck.folders.includes(flag))
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(deckInfoOf);
}

/**
 * The decks of one simple folder, newest first — the folder page's
 * member list. Exact-name match (folder identity is case-sensitive);
 * decks without a simple folder count as members of »Eigene«; drafts
 * never appear on folder pages. Unknown names yield the empty list.
 */
export function folderMembers(deckList: readonly Deck[], folder: string): DeckInfo[] {
    return deckList
        .filter((deck) => !blocksSetMembership(deck.folders))
        .filter((deck) => (firstSimpleFolder(deck.folders) ?? FOLDER_DEFAULT) === folder)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(deckInfoOf);
}
