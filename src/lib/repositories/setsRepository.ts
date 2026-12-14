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
 * sets, where a set is a named, ordered collection of deck slugs. Set
 * records travel on the device-sync wire (#38): the full-sync envelope
 * carries them with member content hashes, merged last-write-wins by
 * `updatedAt` — while share links stay set-free, and learning progress
 * stays per deck in the decks' kk-state records. A record of a wrong
 * shape is rejected entry by entry — invalid sets are dropped, valid
 * ones survive in their stored order.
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
    /**
     * Last content change (create / rename / membership write) — the
     * last-write-wins clock of the device sync. Records stored before
     * the field existed normalize it to `createdAt`.
     */
    updatedAt: EpochMs;
}

/**
 * Re-brands a validated slug string through the one checked constructor
 * (the decks repository's storage-edge pattern).
 */
function slugFromString(value: string): Slug {
    return makeSlug(value.slice(0, 16), value.slice(17));
}

/**
 * Valid member slugs of one candidate entry: invalid slugs drop,
 * duplicates dedupe (pick order preserved).
 */
function deckSlugsOf(raw: readonly unknown[]): Slug[] {
    const deckSlugs: Slug[] = [];
    for (const slug of raw) {
        if (typeof slug !== "string" || !isSlug(slug)) continue;
        if (deckSlugs.some((s) => s === slug)) continue;
        deckSlugs.push(slugFromString(slug));
    }
    return deckSlugs;
}

/**
 * Coerces one candidate into a set record, or null when any field is
 * invalid: slug shape, name as a deck title, epoch timestamps. A missing
 * `updatedAt` defaults to `createdAt` (pre-sync records stay valid).
 */
function setRecordOf(r: Record<string, unknown>): SetRecord | null {
    if (typeof r.slug !== "string" || !isSlug(r.slug)) return null;
    if (typeof r.name !== "string" || typeof r.createdAt !== "number") return null;
    const updatedAtRaw = r.updatedAt ?? r.createdAt;
    if (typeof updatedAtRaw !== "number") return null;
    if (!Array.isArray(r.deckSlugs)) return null;
    try {
        return {
            slug: slugFromString(r.slug),
            name: parseDeckTitle(r.name),
            deckSlugs: deckSlugsOf(r.deckSlugs),
            createdAt: makeEpochMs(r.createdAt),
            updatedAt: makeEpochMs(updatedAtRaw),
        };
    } catch {
        return null;
    }
}

/**
 * Coerces an unknown parsed value into valid set records: entries with a
 * valid slug, a parseable name and an array of valid deck slugs survive,
 * everything else is dropped. A missing `updatedAt` defaults to
 * `createdAt`; a present but invalid one drops the entry. Duplicate set
 * slugs keep the first occurrence.
 */
export function normalizeSetRecords(input: unknown): SetRecord[] {
    if (!Array.isArray(input)) return [];
    const seen = new Set<string>();
    const out: SetRecord[] = [];
    for (const item of input) {
        if (typeof item !== "object" || item === null) continue;
        const record = setRecordOf(item as Record<string, unknown>);
        if (!record || seen.has(record.slug)) continue;
        seen.add(record.slug);
        out.push(record);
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
