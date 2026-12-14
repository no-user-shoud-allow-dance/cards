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
 * The folder-page member derivation and the row shape the shared deck
 * grid renders. Pure companion of the folder page's `derived` (runes
 * modules are not bun-testable — this module is the test surface, the
 * `simpleFolders.ts` pattern).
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
