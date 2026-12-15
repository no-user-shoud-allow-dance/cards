import {
    DRAFT_FOLDER,
    FOLDER_DEFAULT,
    SPECIAL_FOLDERS,
    firstSimpleFolder,
} from "#lib/core/deck/identity";
import type { Deck } from "#components/model/deckView";
import { deckInfoOf, type DeckInfo } from "#components/model/folderMembers";

/**
 * The deck library's grouping — one derivation for every surface that
 * lists the decks by folder (the home page, the batch rename page and
 * the bulk management page, the `folderMembers.ts` pattern). Pure
 * companion of the pages' `derived` (runes modules are not
 * bun-testable — this module is the test surface).
 */

/** One folder group: the simple folder's name (»Eigene« fallback) and its rows. */
export interface DeckGroup {
    folder: string;
    decks: DeckInfo[];
}

/**
 * The three fixed sections of the deck library: simple-folder groups,
 * the drafts group and the archive group. Drafts and archived decks are
 * the set-blocking tags — they never sit inside a folder group.
 */
export interface DeckGroups {
    /** Simple-folder groups, locale-sorted by folder name, newest-first rows. */
    folders: DeckGroup[];
    /** Unsaved drafts (`#drafts`) — the fixed „Entwürfe“ group, newest first. */
    drafts: DeckInfo[];
    /** Deep-archived decks (`#archive`) — the fixed „Archiv“ group, newest first. */
    archived: DeckInfo[];
}

/**
 * Groups the decks into their library sections: every deck under its
 * first simple folder (»Eigene« when it has none), drafts (`#drafts`)
 * into their own group, deep-archived decks (`#archive`) into theirs —
 * a deck can never carry both (the deck page offers archiving only to
 * saved decks). Folder groups sort locale-style, rows newest first.
 */
export function groupDecksByFolder(deckList: readonly Deck[]): DeckGroups {
    const folders = new Map<string, DeckInfo[]>();
    const drafts: DeckInfo[] = [];
    const archived: DeckInfo[] = [];
    const sorted = [...deckList].sort((a, b) => b.createdAt - a.createdAt);
    for (const deck of sorted) {
        if (deck.folders.includes(DRAFT_FOLDER)) {
            drafts.push(deckInfoOf(deck));
            continue;
        }
        if (deck.folders.includes(SPECIAL_FOLDERS.archive)) {
            archived.push(deckInfoOf(deck));
            continue;
        }
        const folder = firstSimpleFolder(deck.folders) ?? FOLDER_DEFAULT;
        const rows = folders.get(folder) ?? [];
        rows.push(deckInfoOf(deck));
        folders.set(folder, rows);
    }
    return {
        folders: [...folders.entries()]
            .map(([folder, decks]) => ({ folder, decks }))
            .sort((a, b) => a.folder.localeCompare(b.folder)),
        drafts,
        archived,
    };
}
