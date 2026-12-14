import { describe, expect, test } from "bun:test";
import { makeEpochMs } from "#lib/core/primitives";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import { serializeCard } from "#lib/core/deck/serialize";
import { deckHashFromString, hashDeckContent, type DeckHash } from "#lib/core/deck/hash";
import { cardIdFromString } from "#lib/core/deck/ids";
import { makeSlug, parseDeckTitle, type Slug } from "#lib/core/deck/identity";
import { answerCard, newDeckState } from "#lib/core/learning/state";
import type { DeckEntry } from "#lib/repositories/decksRepository";
import type { SetRecord } from "#lib/repositories/setsRepository";
import { buildSetsBodies, decodeFullSync, encodeFullSync, type SetsBody } from "#lib/sync/protocol";
import {
    applyRemoteDecks,
    localHash,
    mergeSyncItems,
    mergeSyncSets,
    resolveSyncSets,
} from "#lib/sync/merge";
import type { FullSyncItem } from "#lib/sync/protocol";

function entryOf(markdown: string, suffix: string): DeckEntry {
    const doc = parse(makeRawMarkdown(markdown));
    return {
        slug: makeSlug("0123456789abcdef", suffix),
        createdAt: makeEpochMs(0),
        doc,
    };
}

const entryA = entryOf("# A\namo - lieben\n", "aaaa");
const entryB = entryOf("# B\nhello - hallo\n", "bbbb");
const hashA = localHash(entryA);
const hashB = localHash(entryB);
const cidA = entryA.doc.cards[0]!.id;

const stateA = answerCard(newDeckState(hashA, makeEpochMs(100)), cidA, true, makeEpochMs(200));
const itemA: FullSyncItem = { entry: entryA, state: stateA, hash: hashA };
const itemB: FullSyncItem = { entry: entryB, state: null, hash: hashB };

describe("localHash", () => {
    test("content hash of the entry's document", () => {
        expect(localHash(entryA)).toBe(hashDeckContent(entryA.doc, serializeCard));
    });
});

describe("mergeSyncItems", () => {
    test("unknown remote decks are added, known hashes merge states only", () => {
        const remote: FullSyncItem[] = [
            { entry: entryA, state: null, hash: hashA }, // same hash, no state
            itemB,
        ];
        const res = mergeSyncItems([itemA], remote);
        expect(res.added).toBe(1);
        expect(res.merged).toBe(1);
        expect(res.items).toHaveLength(2);
        const merged = res.items.find((i) => i.hash === hashA)!;
        // identical hash = identical content → local entry wins, local state kept
        expect(merged.entry).toBe(entryA);
        expect(merged.state).toBe(stateA);
    });

    test("identical hashes on both sides do not duplicate", () => {
        const res = mergeSyncItems([itemA], [itemA]);
        expect(res.items).toHaveLength(1);
        expect(res.added).toBe(0);
        expect(res.merged).toBe(1);
    });
});

describe("applyRemoteDecks", () => {
    test("decoded remote decks become entries; empty states → null state", () => {
        const res = applyRemoteDecks([itemA], [], (doc, hash) => ({
            slug: makeSlug(hash.slice(0, 16), "cccc"),
            createdAt: makeEpochMs(0),
            doc,
        }));
        expect(res.items).toHaveLength(1);
    });

    test("remote deck with states lands as a new item", () => {
        const docB = entryB.doc;
        const cidB = docB.cards[0]!.id;
        const res = applyRemoteDecks(
            [itemA],
            [
                {
                    doc: docB,
                    states: {
                        [cidB]: {
                            cardId: cardIdFromString(cidB),
                            box: 3 as never,
                            lapses: 1,
                            lastReviewed: makeEpochMs(50),
                            overviewDone: true,
                        },
                    },
                    deckHash: hashB,
                },
            ],
            (doc, _hash) => ({
                slug: makeSlug("0123456789abcdef", "bbbb"),
                createdAt: makeEpochMs(0),
                doc,
            })
        );
        expect(res.added).toBe(1);
        const added = res.items.find((i) => i.hash === hashB)!;
        expect(added.state?.cards[cidB]?.box).toBe(3);
        expect(added.state?.cards[cidB]?.overviewDone).toBe(true);
    });
});

/** A minimal set record for the merge tests. */
function setOf(suffix: string, updatedAt: number, name = "S"): SetRecord {
    return {
        slug: makeSlug("0123456789abcdef", suffix),
        name: parseDeckTitle(name),
        deckSlugs: [],
        createdAt: makeEpochMs(1),
        updatedAt: makeEpochMs(updatedAt),
    };
}

describe("mergeSyncSets", () => {
    test("unknown remote sets are added to the union", () => {
        const localA = setOf("aa01", 10);
        const remoteB = setOf("bb02", 5);
        const res = mergeSyncSets([localA], [remoteB]);
        expect(res.added).toBe(1);
        expect(res.merged).toBe(0);
        expect(res.records).toEqual([localA, remoteB]);
    });

    test("same slug: the newer updatedAt wins wholesale", () => {
        const localS = setOf("aa01", 10, "Alt");
        const remoteS = {
            ...setOf("aa01", 20, "Neu"),
            deckSlugs: [makeSlug("0123456789abcdef", "cccc")],
        };
        const res = mergeSyncSets([localS], [remoteS]);
        expect(res.added).toBe(0);
        expect(res.merged).toBe(1);
        expect(res.records).toEqual([remoteS]);
    });

    test("equal updatedAt keeps the local record (deterministic tie-break)", () => {
        const localS = setOf("aa01", 10, "Alt");
        const remoteS = setOf("aa01", 10, "Neu");
        const res = mergeSyncSets([localS], [remoteS]);
        expect(res.added).toBe(0);
        expect(res.merged).toBe(0);
        expect(res.records).toEqual([localS]);
    });

    test("an older remote record loses", () => {
        const localS = setOf("aa01", 20, "Alt");
        const remoteS = setOf("aa01", 10, "Neu");
        expect(mergeSyncSets([localS], [remoteS]).records).toEqual([localS]);
    });
});

describe("resolveSyncSets", () => {
    const deckA = makeSlug("0123456789abcdef", "aaaa");
    const deckB = makeSlug("0123456789abcdef", "bbbb");
    const hashA = deckHashFromString("aaaaaaaaaaaaaaaa");
    const hashB = deckHashFromString("bbbbbbbbbbbbbbbb");
    const unknownHash = deckHashFromString("cccccccccccccccc");
    const slugOfHash = new Map<DeckHash, Slug>([
        [hashA, deckA],
        [hashB, deckB],
    ]);

    const bodyOf = (suffix: string, m: DeckHash[], n = "S"): SetsBody => ({
        s: makeSlug("0123456789abcdef", suffix),
        n,
        m,
        c: makeEpochMs(1),
        u: makeEpochMs(2),
    });

    test("member hashes resolve to local slugs in pick order", () => {
        const res = resolveSyncSets([bodyOf("ss01", [hashA, hashB])], slugOfHash);
        expect(res.skipped).toBe(0);
        expect(res.records).toEqual([
            {
                slug: makeSlug("0123456789abcdef", "ss01"),
                name: parseDeckTitle("S"),
                deckSlugs: [deckA, deckB],
                createdAt: makeEpochMs(1),
                updatedAt: makeEpochMs(2),
            },
        ]);
    });

    test("unresolvable member hashes drop (ghost filtering)", () => {
        const res = resolveSyncSets([bodyOf("ss01", [hashA, unknownHash])], slugOfHash);
        expect(res.skipped).toBe(0);
        expect(res.records[0]!.deckSlugs).toEqual([deckA]);
    });

    test("a body with zero resolvable members is skipped and counted", () => {
        const res = resolveSyncSets(
            [bodyOf("ss01", [unknownHash]), bodyOf("ss02", [hashB])],
            slugOfHash
        );
        expect(res.skipped).toBe(1);
        expect(res.records.map((r) => r.slug)).toEqual([makeSlug("0123456789abcdef", "ss02")]);
    });

    test("an invalid name drops the record after resolution", () => {
        const res = resolveSyncSets([bodyOf("ss01", [hashA], "x".repeat(101))], slugOfHash);
        expect(res.records).toEqual([]);
    });
});

describe("apply-path integration (decode → deck merge → set resolve → store)", () => {
    test("sets resolve against the merged deck list and land through the store", async () => {
        // Local device: deck A (hashA) and one older set S1.
        const localEntryA = entryOf("# A\namo - lieben\n", "aaaa");
        const hashA = localHash(localEntryA);
        const setS1: SetRecord = {
            slug: makeSlug("0123456789abcdef", "ss01"),
            name: parseDeckTitle("S1 local"),
            deckSlugs: [localEntryA.slug],
            createdAt: makeEpochMs(1),
            updatedAt: makeEpochMs(1),
        };
        // Remote device: the same deck A under its own slug (same hash),
        // a new deck B, and three set records (S1 newer, S2 new, S3 ghosted).
        const remoteEntryA = entryOf("# A\namo - lieben\n", "zzzz");
        const remoteEntryB = entryOf("# B\nhello - hallo\n", "yyyy");
        const hashB = localHash(remoteEntryB);
        const remoteRecords: SetRecord[] = [
            {
                slug: setS1.slug,
                name: parseDeckTitle("S1 remote"),
                deckSlugs: [remoteEntryA.slug, remoteEntryB.slug],
                createdAt: makeEpochMs(1),
                updatedAt: makeEpochMs(50),
            },
            {
                slug: makeSlug("0123456789abcdef", "ss02"),
                name: parseDeckTitle("S2"),
                deckSlugs: [remoteEntryB.slug],
                createdAt: makeEpochMs(2),
                updatedAt: makeEpochMs(2),
            },
            {
                // The only member is a ghost on the sender side: it never
                // reaches the wire, the body arrives with zero members.
                slug: makeSlug("0123456789abcdef", "ss03"),
                name: parseDeckTitle("S3"),
                deckSlugs: [makeSlug("0123456789abcdef", "gggg")],
                createdAt: makeEpochMs(3),
                updatedAt: makeEpochMs(3),
            },
        ];
        const hashOfSlug = new Map<Slug, DeckHash>([
            [remoteEntryA.slug, hashA],
            [remoteEntryB.slug, hashB],
        ]);
        const envelope = encodeFullSync(
            [
                { entry: remoteEntryA, state: null, hash: hashA },
                { entry: remoteEntryB, state: null, hash: hashB },
            ],
            buildSetsBodies(remoteRecords, hashOfSlug)
        );

        // Receiving side: decode, merge decks first.
        const decoded = decodeFullSync(envelope);
        expect(decoded.sets).toHaveLength(3);
        const localItems: FullSyncItem[] = [{ entry: localEntryA, state: null, hash: hashA }];
        const deckResult = applyRemoteDecks(localItems, decoded.decks, (doc, hash) => ({
            slug: makeSlug(hash.slice(0, 16), "newb"),
            createdAt: makeEpochMs(0),
            doc,
        }));
        expect(deckResult.added).toBe(1);
        const newB = deckResult.items.find((i) => i.hash === hashB)!;

        // Then sets: resolve against the merged deck list, skip ghosts.
        const slugOfHash = new Map(
            deckResult.items.map((i): [DeckHash, Slug] => [i.hash, i.entry.slug])
        );
        const resolved = resolveSyncSets(decoded.sets, slugOfHash);
        expect(resolved.skipped).toBe(1);

        // A fake sets store (array + upsert, mirroring setsStore).
        let store: SetRecord[] = [setS1];
        const upsert = async (record: SetRecord): Promise<void> => {
            store = store.some((r) => r.slug === record.slug)
                ? store.map((r) => (r.slug === record.slug ? record : r))
                : [...store, record];
        };

        // The apply path: merge LWW, upsert the records taken from remote.
        const local = [...store];
        const merged = mergeSyncSets(local, resolved.records);
        for (const record of merged.records) {
            if (!local.includes(record)) await upsert(record);
        }

        expect(merged.added).toBe(1);
        expect(merged.merged).toBe(1);
        expect(store).toHaveLength(2);
        const s1 = store.find((r) => r.slug === setS1.slug)!;
        expect(s1.name).toBe("S1 remote");
        // Members resolved to local slugs: the local deck A slug and the
        // freshly minted local slug of the added deck B.
        expect(s1.deckSlugs).toEqual([localEntryA.slug, newB.entry.slug]);
        const s2 = store.find((r) => r.slug === makeSlug("0123456789abcdef", "ss02"))!;
        expect(s2.deckSlugs).toEqual([newB.entry.slug]);
    });
});
