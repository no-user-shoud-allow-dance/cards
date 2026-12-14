import type { PageLoad } from "./$types";

/**
 * Pure passthrough: the special section's route key is the page's
 * identity (`drafts`/`archive` — the `specialFolderKeyOf` whitelist
 * decides the rest) — no storage in the load. The page initializes its
 * stores itself, like the folder pages.
 */
export const load: PageLoad = ({ params }) => ({
    key: params.key,
});
