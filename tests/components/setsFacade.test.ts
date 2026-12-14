import { describe, expect, mock, test } from "bun:test";
import { makeEpochMs } from "#lib/core/primitives";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import {
    DRAFT_FOLDER,
    makeSlug,
    parseDeckTitle,
    SPECIAL_FOLDERS,
    type Slug,
} from "#lib/core/deck/identity";
import { entryToLoadedDeck, type LoadedDeck } from "#components/model/deckView";
import type { SetRecord } from "#lib/repositories/setsRepository";

/**
 * The set switch's bulk write (#44 D6): `sets.setPureMode` loops the
 * set's members and writes one per-deck override each — ghost members
 * (deleted decks, drafts) drop out, unknown slugs and empty sets
 * no-op.
 *
 * The facade is a runes module (.svelte.ts): under Bun the Svelte
 * compiler does not run, so `$state`/`$derived` get identity polyfills
 * (the pattern of tests/sync/teardown.test.ts). The identity `$derived`
 * snapshots at construction make the ORDER matter: the records must sit
 * in `setsStore` before the facade module is first imported. The
 * `decks` facade is the seam under test — mocked away: the fake records
 * every `setPureMode` call and serves the compiled members the facade
 * resolves.
 */
(globalThis as unknown as Record<string, unknown>).$state = (value: unknown) => value;
(globalThis as unknown as Record<string, unknown>).$derived = (value: unknown) => value;

const SLUG_A = makeSlug("0123456789abcdef", "ab12");
const SLUG_B = makeSlug("0123456789abcdef", "cd34");
const SLUG_DRAFT = makeSlug("ffffffffffffffff", "ef56");
const SLUG_ARCHIVED = makeSlug("eeeeeeeeeeeeeeee", "ee78");
const SLUG_GHOST = makeSlug("dddddddddddddddd", "dead");
const SET_SLUG = makeSlug("aaaaaaaaaaaaaaaa", "aa11");
const GHOSTLY_SET_SLUG = makeSlug("bbbbbbbbbbbbbbbb", "bb22");
const EMPTY_SET_SLUG = makeSlug("cccccccccccccccc", "cc33");

/** A compiled member deck the fake decks facade serves. */
function memberOf(slug: Slug, folders: string[] = []): LoadedDeck {
    return entryToLoadedDeck(
        { slug, createdAt: makeEpochMs(0), doc: parse(makeRawMarkdown("# M\namo - lieben\n")) },
        { errors: [], folders, state: undefined, pureModeDefault: false }
    );
}

/** The recorded per-member writes; reset at each test's start. */
let pureModeCalls: [string, boolean][] = [];

const membersBySlug = new Map<string, LoadedDeck>([
    [SLUG_A as string, memberOf(SLUG_A)],
    [SLUG_B as string, memberOf(SLUG_B)],
    [SLUG_DRAFT as string, memberOf(SLUG_DRAFT, [DRAFT_FOLDER])],
    [SLUG_ARCHIVED as string, memberOf(SLUG_ARCHIVED, [SPECIAL_FOLDERS.archive])],
]);

// Registered before the facade import resolves the module.
mock.module("#components/model/decks.svelte", () => ({
    decks: {
        load: (slug: string): LoadedDeck | null => membersBySlug.get(slug) ?? null,
        setPureMode: async (slug: string, value: boolean): Promise<void> => {
            pureModeCalls.push([slug, value]);
        },
    },
}));

const { setsStore } = await import("#lib/state/sets.svelte.ts");

/** A stored set record over the given member slugs, in pick order. */
function recordOf(slug: Slug, deckSlugs: Slug[]): SetRecord {
    return {
        slug,
        name: parseDeckTitle("Buch: Lektion 1"),
        deckSlugs,
        createdAt: makeEpochMs(0),
        updatedAt: makeEpochMs(0),
    };
}

// The facade snapshots the store at import (identity $derived) — seed first.
await setsStore.init();
await setsStore.upsert(recordOf(SET_SLUG, [SLUG_A, SLUG_B]));
await setsStore.upsert(recordOf(GHOSTLY_SET_SLUG, [SLUG_A, SLUG_GHOST, SLUG_DRAFT, SLUG_ARCHIVED]));
await setsStore.upsert(recordOf(EMPTY_SET_SLUG, []));

const { sets } = await import("#components/model/sets.svelte.ts");

describe("sets.setPureMode — the set switch's bulk write (#44)", () => {
    test("writes one override per member deck, in pick order", async () => {
        pureModeCalls = [];
        await sets.setPureMode(SET_SLUG, true);
        expect(pureModeCalls).toEqual([
            [SLUG_A, true],
            [SLUG_B, true],
        ]);
    });

    test("`false` pins off per member — a real write, not a delete", async () => {
        pureModeCalls = [];
        await sets.setPureMode(SET_SLUG, false);
        expect(pureModeCalls).toEqual([
            [SLUG_A, false],
            [SLUG_B, false],
        ]);
    });

    test("ghost, draft and archived members are skipped (#50)", async () => {
        pureModeCalls = [];
        await sets.setPureMode(GHOSTLY_SET_SLUG, true);
        expect(pureModeCalls).toEqual([[SLUG_A, true]]);
    });

    test("unknown slug and empty set are no-ops", async () => {
        pureModeCalls = [];
        await sets.setPureMode("0000000000000000-xxxx", true);
        await sets.setPureMode(EMPTY_SET_SLUG, true);
        expect(pureModeCalls).toEqual([]);
    });
});
