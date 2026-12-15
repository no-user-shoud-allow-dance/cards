import { afterAll, describe, expect, test } from "bun:test";
import { ErrorCode } from "#lib/core/errors";
import { makeEpochMs } from "#lib/core/primitives";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import {
    DRAFT_FOLDER,
    FOLDER_DEFAULT,
    makeSlug,
    parseFolderName,
    SPECIAL_FOLDERS,
    type FolderName,
    type Slug,
} from "#lib/core/deck/identity";
import type { DeckEntry } from "#lib/repositories/decksRepository";

/**
 * The bulk helpers of the management page (#61 D7):
 * `removeAll`/`moveAll`/`archiveAll`/`unarchiveAll` loop the
 * single-deck primitives, construct their own homogeneous subsets
 * (drafts and archived decks never move; only archived decks
 * unarchive), skip ghost slugs and return per-action counts.
 *
 * The facade is a runes module (.svelte.ts): under Bun the Svelte
 * compiler does not run, so `$state`/`$derived` get identity polyfills
 * (the pattern of tests/components/setsFacade.test.ts). The real
 * stores are used on purpose — the facade is a module singleton, so
 * `mock.module` here would bind it to the stubs for every later file
 * in Bun's shared test process. The seeded world is asserted through
 * the stores' observable state, not call recording; `afterAll` removes
 * every seed so later suites start clean.
 */
(globalThis as unknown as Record<string, unknown>).$state = (value: unknown) => value;
(globalThis as unknown as Record<string, unknown>).$derived = (value: unknown) => value;

const SLUG_A = makeSlug("0123456789abcdef", "aa01");
const SLUG_B = makeSlug("0123456789abcdef", "bb02");
const SLUG_DRAFT = makeSlug("1111111111111111", "dd03");
const SLUG_ARCHIVED = makeSlug("2222222222222222", "ee04");
const SLUG_GHOST = makeSlug("3333333333333333", "gh05");
const ALL_SLUGS = [SLUG_A, SLUG_B, SLUG_DRAFT, SLUG_ARCHIVED] as const;

const F_LATIN = parseFolderName("Latein");
const F_GREEK = parseFolderName("Griechisch");

/** A stored deck entry with a fixed slug (one valid card, so views compile). */
function entryOf(slug: Slug, title: string): DeckEntry {
    return {
        slug,
        createdAt: makeEpochMs(0),
        doc: parse(makeRawMarkdown(`# ${title}\namo - lieben\n`)),
    };
}

/** The seeded world: [slug, title] in store order. */
const SEEDS: [Slug, string][] = [
    [SLUG_A, "Alpha"],
    [SLUG_B, "Beta"],
    [SLUG_DRAFT, "Draft-1"],
    [SLUG_ARCHIVED, "Rho"],
];

// Seed through the stores' public API (memory engine under Bun), then
// import the facade.
const { deckStore } = await import("#lib/state/decks.svelte.ts");
const { learningStore } = await import("#lib/state/learning.svelte.ts");
await deckStore.init();
await learningStore.init();
const { decks } = await import("#components/model/decks.svelte.ts");

/** The live folder view of a slug — the observable the bulk writes land on. */
function foldersOf(slug: string): FolderName[] | undefined {
    return learningStore.foldersFor(slug);
}

/**
 * Lets the facade's fire-and-forget writes settle: `decks.remove`
 * drops the learning record via `void learningStore.removeDeck(...)`,
 * so one macrotask tick must pass before the record's absence is
 * observable (the memory engine resolves within the microtask queue).
 */
async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

/** Rebuilds the seeded world (fixed store order) after a destructive test. */
async function resetState(): Promise<void> {
    for (const slug of ALL_SLUGS) {
        await deckStore.remove(slug);
        await learningStore.removeDeck(slug);
    }
    for (const [slug, title] of SEEDS) await deckStore.put(entryOf(slug, title));
    await learningStore.setFolders(SLUG_A, [F_LATIN]);
    await learningStore.setFolders(SLUG_B, [FOLDER_DEFAULT]);
    await learningStore.setFolders(SLUG_DRAFT, [DRAFT_FOLDER]);
    await learningStore.setFolders(SLUG_ARCHIVED, [SPECIAL_FOLDERS.archive, F_LATIN]);
}

afterAll(async () => {
    // Leave the shared store as it was found — later suites (the sync
    // teardown) count the records the exchanges write.
    for (const slug of ALL_SLUGS) {
        await deckStore.remove(slug);
        await learningStore.removeDeck(slug);
    }
});

describe("decks.moveAll — the bulk move write (#61)", () => {
    test("moves only saved, non-archived decks — drafts, archived and ghosts stay", async () => {
        await resetState();
        const moved = await decks.moveAll(
            [SLUG_A, SLUG_ARCHIVED, SLUG_DRAFT, SLUG_GHOST, SLUG_B],
            String(F_GREEK)
        );
        expect(moved).toBe(2);
        expect(foldersOf(SLUG_A)).toEqual([F_GREEK]);
        expect(foldersOf(SLUG_B)).toEqual([F_GREEK]);
        // The excluded decks keep their folders.
        expect(foldersOf(SLUG_DRAFT)).toEqual([DRAFT_FOLDER]);
        expect(foldersOf(SLUG_ARCHIVED)).toEqual([SPECIAL_FOLDERS.archive, F_LATIN]);
    });

    test("an invalid folder name throws once before any write", async () => {
        await resetState();
        let code: string | null = null;
        try {
            await decks.moveAll([SLUG_A, SLUG_B], "#reserved");
        } catch (error) {
            code = (error as { code?: string }).code ?? null;
        }
        expect(code).toBe(ErrorCode.FOLDER_RESERVED_PREFIX);
        expect(foldersOf(SLUG_A)).toEqual([F_LATIN]);
        expect(foldersOf(SLUG_B)).toEqual([FOLDER_DEFAULT]);
    });

    test("an empty selection is a no-op", async () => {
        await resetState();
        expect(await decks.moveAll([], String(F_GREEK))).toBe(0);
        expect(foldersOf(SLUG_A)).toEqual([F_LATIN]);
    });
});

describe("decks.archiveAll — the bulk archive write (#61)", () => {
    test("archives only saved, currently unarchived decks", async () => {
        await resetState();
        const archived = await decks.archiveAll([SLUG_A, SLUG_DRAFT, SLUG_ARCHIVED, SLUG_GHOST]);
        expect(archived).toBe(1);
        expect(foldersOf(SLUG_A)).toEqual([F_LATIN, SPECIAL_FOLDERS.archive]);
        expect(foldersOf(SLUG_DRAFT)).toEqual([DRAFT_FOLDER]);
    });

    test("a second run over the same selection archives nothing (idempotent)", async () => {
        await resetState();
        await decks.archiveAll([SLUG_A]);
        expect(await decks.archiveAll([SLUG_A, SLUG_ARCHIVED])).toBe(0);
        expect(foldersOf(SLUG_A)).toEqual([F_LATIN, SPECIAL_FOLDERS.archive]);
    });
});

describe("decks.unarchiveAll — the bulk unarchive write (#61)", () => {
    test("unarchives only currently archived decks, folders intact", async () => {
        await resetState();
        const unarchived = await decks.unarchiveAll([SLUG_A, SLUG_ARCHIVED, SLUG_GHOST]);
        expect(unarchived).toBe(1);
        expect(foldersOf(SLUG_ARCHIVED)).toEqual([F_LATIN]);
        expect(foldersOf(SLUG_A)).toEqual([F_LATIN]);
    });

    test("unarchived decks leave the archive subset (homogeneous by construction)", async () => {
        await resetState();
        await decks.unarchiveAll([SLUG_ARCHIVED]);
        expect(await decks.unarchiveAll([SLUG_ARCHIVED, SLUG_A])).toBe(0);
        expect(foldersOf(SLUG_ARCHIVED)).toEqual([F_LATIN]);
    });
});

describe("decks.removeAll — the bulk delete write (#61)", () => {
    test("removes every still-existing deck, drafts included, and skips ghosts", async () => {
        await resetState();
        const removed = await decks.removeAll([SLUG_A, SLUG_DRAFT, SLUG_GHOST]);
        expect(removed).toBe(2);
        expect(deckStore.entries.map((e) => e.slug as string)).toEqual([SLUG_B, SLUG_ARCHIVED]);
        // The learning records went with the decks (fire-and-forget — settle).
        await settle();
        expect(foldersOf(SLUG_A)).toBeUndefined();
        expect(foldersOf(SLUG_DRAFT)).toBeUndefined();
    });

    test("an empty selection is a no-op", async () => {
        await resetState();
        expect(await decks.removeAll([])).toBe(0);
        expect(deckStore.entries.map((e) => e.slug as string)).toEqual([
            SLUG_A,
            SLUG_B,
            SLUG_DRAFT,
            SLUG_ARCHIVED,
        ]);
    });
});
