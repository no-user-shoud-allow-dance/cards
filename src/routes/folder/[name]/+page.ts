import type { PageLoad } from "./$types";

/**
 * Pure passthrough: the folder's exact name is the route's identity
 * (percent-encoded in the URL, decoded by the router) — no storage in
 * the load. The page initializes its stores itself, like the home page.
 */
export const load: PageLoad = ({ params }) => ({
    folder: params.name,
});
