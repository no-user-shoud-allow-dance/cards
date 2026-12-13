/**
 * Local-image reference scanning over raw deck payloads (L0). The GC
 * sweep and the share/export hints need "which `kkimg:<hash>` refs are
 * in this deck" without parsing — raw markdown never leaves the storage
 * layer here, honoring the L0 rule. Pure string function; the ref
 * shape is defined by core's KKIMG_PATTERN.
 */

// Capture variant of the core reference scheme: 64 lowercase hex chars.
const KKIMG_REF = /kkimg:([0-9a-f]{64})/g;

/**
 * Every `kkimg:<sha256hex>` hash referenced in a raw deck payload,
 * deduplicated, in first-appearance order.
 */
export function kkimgRefs(raw: string): string[] {
    const hashes = new Set<string>();
    for (const match of raw.matchAll(KKIMG_REF)) hashes.add(match[1]!);
    return [...hashes];
}
