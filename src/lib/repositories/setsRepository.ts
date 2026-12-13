import {
    isSlug,
    makeSlug,
    parseDeckTitle,
    type DeckTitle,
    type Slug,
} from "#lib/core/deck/identity";
import { makeEpochMs, type EpochMs } from "#lib/core/primitives";
import { smallEngine } from "#lib/storage/detect";
import { readJson, writeJson } from "#lib/storage/engine";
import { STORAGE } from "#lib/storage/keys";

/**
 * Sets repository — ONE versioned JSON record under kk-sets: the list of
 * sets, where a set is a named, ordered collection of deck slugs. A set
 * is device-local UI metadata (like folders), never synced or shared;
 * learning progress stays per deck in the decks' kk-state records. A
 * record of a wrong shape is rejected entry by entry — invalid sets are
 * dropped, valid ones survive in their stored order.
 */

/** One stored set. */
export interface SetRecord {
    /** Stable identity; never changes after creation (rename keeps it). */
    slug: Slug;
    /** Parsed like a deck title: trimmed, collapsed, non-empty, ≤ 100 chars. */
    name: DeckTitle;
    /** Member deck slugs in pick order; deduplicated. */
    deckSlugs: Slug[];
    createdAt: EpochMs;
}

/**
 * Re-brands a validated slug string through the one checked constructor
 * (the decks repository's storage-edge pattern).
 */
function slugFromString(value: string): Slug {
    return makeSlug(value.slice(0, 16), value.slice(17));
}

/**
 * Coerces an unknown parsed value into valid set records: entries with a
 * valid slug, a parseable name and an array of valid deck slugs survive,
 * everything else is dropped. Duplicate set slugs keep the first
 * occurrence; duplicate deck slugs inside one set are removed (entry
 * order preserved).
 */
export function normalizeSetRecords(input: unknown): SetRecord[] {
    if (!Array.isArray(input)) return [];
    const seen = new Set<string>();
    const out: SetRecord[] = [];
    for (const item of input) {
        if (typeof item !== "object" || item === null) continue;
        const r = item as Record<string, unknown>;
        if (typeof r.slug !== "string" || !isSlug(r.slug)) continue;
        if (typeof r.name !== "string" || typeof r.createdAt !== "number") continue;
        if (!Array.isArray(r.deckSlugs)) continue;
        let name: DeckTitle;
        let createdAt: EpochMs;
        try {
            name = parseDeckTitle(r.name);
            createdAt = makeEpochMs(r.createdAt);
        } catch {
            continue;
        }
        if (seen.has(r.slug)) continue;
        const deckSlugs: Slug[] = [];
        for (const slug of r.deckSlugs) {
            if (typeof slug !== "string" || !isSlug(slug)) continue;
            if (deckSlugs.some((s) => s === slug)) continue;
            deckSlugs.push(slugFromString(slug));
        }
        seen.add(r.slug);
        out.push({ slug: slugFromString(r.slug), name, deckSlugs, createdAt });
    }
    return out;
}

export interface SetsRepository {
    /** The persisted set records; the empty list when missing or corrupt. */
    get(): Promise<SetRecord[]>;
    put(records: SetRecord[]): Promise<void>;
    /** Deletes the record (the store then resets to "no sets"). */
    remove(): Promise<void>;
}

/** One tiny record, so the repository picks a small engine itself. */
export async function createSetsRepository(): Promise<SetsRepository> {
    const engine = await smallEngine();
    const key = STORAGE.localStorage.sets;
    return {
        async get() {
            const value = await readJson(engine, key);
            return normalizeSetRecords(value);
        },
        async put(records) {
            await writeJson(engine, key, records);
        },
        async remove() {
            await engine.delete(key);
        },
    };
}
