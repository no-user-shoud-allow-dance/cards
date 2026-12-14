import { deckHashFromString, hashDeckContent, type DeckHash } from "#lib/core/deck/hash";
import type { Slug } from "#lib/core/deck/identity";
import { serializeCard } from "#lib/core/deck/serialize";
import type { CardId } from "#lib/core/deck/ids";
import type { DeckDocument } from "#lib/core/deck/document";
import { mergeDeckStates, type CardState, type DeckState } from "#lib/core/learning/state";
import { nowEpochMs } from "#lib/core/primitives";
import type { DeckEntry } from "#lib/repositories/decksRepository";
import { normalizeSetRecords, type SetRecord } from "#lib/repositories/setsRepository";
import type { FullSyncItem, SetsBody } from "#lib/sync/protocol";

/**
 * Field-level merge on updatedAt — decks and CardStates. Decks are
 * keyed by content hash: identical hash means identical content, so the
 * local entry wins and only the states merge. Unknown remote decks are
 * added.
 */
export interface MergeResult {
    items: FullSyncItem[];
    added: number;
    merged: number;
}

export function mergeSyncItems(local: FullSyncItem[], remote: FullSyncItem[]): MergeResult {
    const byHash = new Map<DeckHash, FullSyncItem>();
    for (const item of local) byHash.set(item.hash, item);
    let added = 0;
    let merged = 0;
    for (const remoteItem of remote) {
        const existing = byHash.get(remoteItem.hash);
        if (!existing) {
            byHash.set(remoteItem.hash, remoteItem);
            added++;
            continue;
        }
        merged++;
        byHash.set(remoteItem.hash, {
            hash: existing.hash,
            entry: existing.entry,
            state: mergeStates(existing.state, remoteItem.state),
        });
    }
    return { items: [...byHash.values()], added, merged };
}

function mergeStates(local: DeckState | null, remote: DeckState | null): DeckState | null {
    if (!local) return remote;
    if (!remote) return local;
    return mergeDeckStates(local, remote);
}

/**
 * Applies decoded remote decks to the local entry list: parse → entry →
 * merge by hash. Returns the merge counts for the UI report.
 */
export function applyRemoteDecks(
    local: FullSyncItem[],
    remote: { doc: DeckDocument; states: Record<CardId, CardState>; deckHash: DeckHash }[],
    makeEntry: (doc: DeckDocument, hash: DeckHash) => DeckEntry
): MergeResult {
    const remoteItems: FullSyncItem[] = remote.map((r) => {
        const entry = makeEntry(r.doc, r.deckHash);
        const state: DeckState | null = Object.keys(r.states).length
            ? {
                  deckHash: r.deckHash,
                  updatedAt: nowEpochMs(),
                  streak: 0,
                  studyTime: 0,
                  cards: r.states,
              }
            : null;
        return { hash: r.deckHash, entry, state };
    });
    return mergeSyncItems(local, remoteItems);
}

export function localHash(entry: DeckEntry): DeckHash {
    return deckHashFromString(hashDeckContent(entry.doc, serializeCard));
}

/**
 * Set merge (#38) — union by set slug, last-write-wins by `updatedAt`:
 * unknown remote slugs are added, a known slug takes the newer record
 * wholesale, and an equal `updatedAt` keeps the local record (the
 * deterministic tie-break). No delete propagation — parity with decks:
 * a deleted set returns when syncing with a device that still has it.
 */
export interface SetsMergeResult {
    records: SetRecord[];
    added: number;
    merged: number;
}

export function mergeSyncSets(local: SetRecord[], remote: SetRecord[]): SetsMergeResult {
    const bySlug = new Map<string, SetRecord>();
    for (const record of local) bySlug.set(record.slug, record);
    let added = 0;
    let merged = 0;
    for (const remoteRecord of remote) {
        const existing = bySlug.get(remoteRecord.slug);
        if (!existing) {
            bySlug.set(remoteRecord.slug, remoteRecord);
            added++;
        } else if (remoteRecord.updatedAt > existing.updatedAt) {
            bySlug.set(remoteRecord.slug, remoteRecord);
            merged++;
        }
    }
    return { records: [...bySlug.values()], added, merged };
}

/** Resolved set records plus the count of skipped zero-member bodies. */
export interface ResolvedSets {
    records: SetRecord[];
    /** Bodies whose member hashes all failed to resolve — skipped, logged by the caller. */
    skipped: number;
}

/**
 * Resolves decoded set bodies against the post-merge deck list: each
 * member content hash maps to the local slug behind `slugOfHash` (the
 * caller picks the first deck per hash); unresolvable hashes drop —
 * the same lazy ghost-filtering the set compiler does. A body with zero
 * resolvable members is skipped and counted; it returns with its decks
 * on a later sync. Surviving candidates pass through
 * normalizeSetRecords, which brands and drops invalid entries.
 */
export function resolveSyncSets(
    bodies: readonly SetsBody[],
    slugOfHash: ReadonlyMap<DeckHash, Slug>
): ResolvedSets {
    let skipped = 0;
    const candidates: unknown[] = [];
    for (const body of bodies) {
        const deckSlugs = body.m.flatMap((hash) => {
            const slug = slugOfHash.get(hash);
            return slug ? [slug] : [];
        });
        if (deckSlugs.length === 0) {
            skipped++;
            continue;
        }
        candidates.push({
            slug: body.s,
            name: body.n,
            deckSlugs,
            createdAt: body.c,
            updatedAt: body.u,
        });
    }
    return { records: normalizeSetRecords(candidates), skipped };
}
