import { DRAFT_FOLDER, firstSimpleFolder, FOLDER_DEFAULT } from "#lib/core/deck/identity";

/**
 * The folder list offered by the folder-picker dialog: the unique
 * simple folders of all non-draft decks (drafts carry only `#drafts`
 * and contribute nothing), each deck's first simple folder with the
 * default folder as fallback, locale-sorted. The default folder is
 * always included, so the list is never empty — a fresh account still
 * offers „Eigene" next to the new-folder tile.
 *
 * Pure companion of the `decks.simpleFolders` facade getter (runes
 * modules are not bun-testable — this module is the test surface).
 */
export function deriveSimpleFolders(deckFolders: readonly (readonly string[])[]): string[] {
    const seen = new Set<string>();
    for (const folders of deckFolders) {
        if (folders.includes(DRAFT_FOLDER)) continue;
        seen.add(firstSimpleFolder(folders) ?? FOLDER_DEFAULT);
    }
    seen.add(FOLDER_DEFAULT);
    return [...seen].sort((a, b) => a.localeCompare(b));
}
