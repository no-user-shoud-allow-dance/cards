/**
 * SEO helpers: the one module that knows the public site origin. Every
 * route sets its own canonical URL (and og:url) through `canonicalUrl`
 * — the shell in app.html carries no canonical of its own, so no page
 * declares itself a duplicate of the homepage.
 */

export const SITE_ORIGIN = "https://cards-three-beta-66.vercel.app";

/** The canonical URL of a route path (absolute, no trailing slash except `/`). */
export function canonicalUrl(path: string): string {
    const normalized = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
    return `${SITE_ORIGIN}${normalized}`;
}
