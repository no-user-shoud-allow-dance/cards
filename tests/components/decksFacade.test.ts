import { afterAll, describe, expect, mock, test } from "bun:test";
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
 * and the state stores are mocked away
 * (the pattern of tests/components/setsFacade.test.ts). The identity
 * `$derived` snapshots at construction make the ORDER matter: the
 * entries and the folder map must be seeded before the facade module
 * is first imported. `mock.module` is process-global under Bun — the
 * real store modules are captured first and restored in afterAll, so
 * later test files (the sync suite transitively imports the stores)
 * see the real ones again.
 */
(globalThis as unknown as Record<string, unknown>).$state = (value: unknown) => value;
(globalThis as unknown as Record<string, unknown>).$derived = (value: unknown) => value;

// The real store modules, captured before the mocks take their place
// (dynamic imports resolve the .svelte.ts files through the .ts
// suffix, the setsFacade pattern; the bare specifiers below are what
// the mocked consumers import).
const realStores = [
    ["#lib/state/decks.svelte", await import("#lib/state/decks.svelte.ts")],
    ["#lib/state/learning.svelte", await import("#lib/state/learning.svelte.ts")],
    ["#lib/state/images.svelte", await import("#lib/state/images.svelte.ts")],
    ["#lib/state/settings.svelte", await import("#lib/state/settings.svelte.ts")],
    ["#lib/state/folders.svelte", await import("#lib/state/folders.svelte.ts")],
] as const;

const SLUG_A = makeSlug("0123456789abcdef", "aa01");
const SLUG_B = makeSlug("0123456789abcdef", "bb02");
const SLUG_DRAFT = makeSlug("1111111111111111", "dd03");
const SLUG_ARCHIVED = makeSlug("2222222222222222", "ee04");
const SLUG_GHOST = makeSlug("3333333333333333", "gh05");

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

// Seeded before the facade import resolves its identity $derived.
const entries: DeckEntry[] = [
    entryOf(SLUG_A, "Alpha"),
    entryOf(SLUG_B, "Beta"),
    entryOf(SLUG_DRAFT, "Draft-1"),
    entryOf(SLUG_ARCHIVED, "Rho"),
];

/** The live kk-state folder map the learning-store mock serves. */
const foldersBySlug = new Map<string, FolderName[]>([
    [SLUG_A, [F_LATIN]],
    [SLUG_B, [FOLDER_DEFAULT]],
    [SLUG_DRAFT, [DRAFT_FOLDER]],
    [SLUG_ARCHIVED, [SPECIAL_FOLDERS.archive, F_LATIN]],
]);

/** Every setFolders write, as [slug, folders-after]. */
let setFoldersCalls: [string, FolderName[]][] = [];
/** Every deckStore.remove, in order. */
let removeCalls: string[] = [];

mock.module("#lib/state/decks.svelte", () => ({
    deckStore: {
        entries,
        init: async () => {},
        rawRefs: async () => [],
        remove: async (slug: Slug) => {
            const index = entries.findIndex((e) => e.slug === slug);
            if (index >= 0) entries.splice(index, 1);
            removeCalls.push(slug as string);
        },
    },
}));

mock.module("#lib/state/learning.svelte", () => ({
    learningStore: {
        states: {},
        init: async () => {},
        adoptLegacyState: async () => {},
        foldersFor: (slug: string): FolderName[] | null => foldersBySlug.get(slug) ?? null,
        setFolders: async (slug: string, folders: FolderName[]): Promise<void> => {
            foldersBySlug.set(slug, folders);
            setFoldersCalls.push([slug, [...folders]]);
        },
        removeDeck: (slug: string): void => {
            foldersBySlug.delete(slug);
        },
    },
}));

mock.module("#lib/state/images.svelte", () => ({
    imagesStore: { collect: async () => {} },
}));
mock.module("#lib/state/settings.svelte", () => ({
    settingsStore: { pureMode: false },
}));
mock.module("#lib/state/folders.svelte", () => ({
    foldersStore: { rename: async () => {}, remove: async () => {} },
}));

// The store mocks are process-global — hand the real modules back so
// the test files that run after this one import the real stores.
afterAll(() => {
    for (const [specifier, real] of realStores) mock.module(specifier, () => real);
});

const { decks } = await import("#components/model/decks.svelte.ts");

/** Restores the seeded world after a destructive test. */
function resetState(): void {
    entries.length = 0;
    entries.push(
        entryOf(SLUG_A, "Alpha"),
        entryOf(SLUG_B, "Beta"),
        entryOf(SLUG_DRAFT, "Draft-1"),
        entryOf(SLUG_ARCHIVED, "Rho")
    );
    foldersBySlug.set(SLUG_A, [F_LATIN]);
    foldersBySlug.set(SLUG_B, [FOLDER_DEFAULT]);
    foldersBySlug.set(SLUG_DRAFT, [DRAFT_FOLDER]);
    foldersBySlug.set(SLUG_ARCHIVED, [SPECIAL_FOLDERS.archive, F_LATIN]);
    setFoldersCalls = [];
    removeCalls = [];
}

describe("decks.moveAll — the bulk move write (#61)", () => {
    test("moves only saved, non-archived decks — drafts, archived and ghosts stay", async () => {
        resetState();
        const moved = await decks.moveAll(
            [SLUG_A, SLUG_ARCHIVED, SLUG_DRAFT, SLUG_GHOST, SLUG_B],
            String(F_GREEK)
        );
        expect(moved).toBe(2);
        expect(setFoldersCalls).toEqual([
            [SLUG_A, [F_GREEK]],
            [SLUG_B, [F_GREEK]],
        ]);
        // The excluded decks keep their folders.
        expect(foldersBySlug.get(SLUG_DRAFT)).toEqual([DRAFT_FOLDER]);
        expect(foldersBySlug.get(SLUG_ARCHIVED)).toEqual([SPECIAL_FOLDERS.archive, F_LATIN]);
    });

    test("an invalid folder name throws once before any write", async () => {
        resetState();
        let code: string | null = null;
        try {
            await decks.moveAll([SLUG_A, SLUG_B], "#reserved");
        } catch (error) {
            code = (error as { code?: string }).code ?? null;
        }
        expect(code).toBe(ErrorCode.FOLDER_RESERVED_PREFIX);
        expect(setFoldersCalls).toEqual([]);
    });

    test("an empty selection is a no-op", async () => {
        resetState();
        expect(await decks.moveAll([], String(F_GREEK))).toBe(0);
        expect(setFoldersCalls).toEqual([]);
    });
});

describe("decks.archiveAll — the bulk archive write (#61)", () => {
    test("archives only saved, currently unarchived decks", async () => {
        resetState();
        const archived = await decks.archiveAll([SLUG_A, SLUG_DRAFT, SLUG_ARCHIVED, SLUG_GHOST]);
        expect(archived).toBe(1);
        expect(setFoldersCalls).toEqual([[SLUG_A, [F_LATIN, SPECIAL_FOLDERS.archive]]]);
    });

    test("a second run over the same selection archives nothing (idempotent)", async () => {
        resetState();
        await decks.archiveAll([SLUG_A]);
        setFoldersCalls = [];
        expect(await decks.archiveAll([SLUG_A, SLUG_ARCHIVED])).toBe(0);
        expect(setFoldersCalls).toEqual([]);
    });
});

describe("decks.unarchiveAll — the bulk unarchive write (#61)", () => {
    test("unarchives only currently archived decks, folders intact", async () => {
        resetState();
        const unarchived = await decks.unarchiveAll([SLUG_A, SLUG_ARCHIVED, SLUG_GHOST]);
        expect(unarchived).toBe(1);
        expect(setFoldersCalls).toEqual([[SLUG_ARCHIVED, [F_LATIN]]]);
        expect(foldersBySlug.get(SLUG_A)).toEqual([F_LATIN]);
    });

    test("unarchived decks leave the archive subset (homogeneous by construction)", async () => {
        resetState();
        await decks.unarchiveAll([SLUG_ARCHIVED]);
        setFoldersCalls = [];
        expect(await decks.unarchiveAll([SLUG_ARCHIVED, SLUG_A])).toBe(0);
        expect(setFoldersCalls).toEqual([]);
    });
});

describe("decks.removeAll — the bulk delete write (#61)", () => {
    test("removes every still-existing deck, drafts included, and skips ghosts", async () => {
        resetState();
        const removed = await decks.removeAll([SLUG_A, SLUG_DRAFT, SLUG_GHOST]);
        expect(removed).toBe(2);
        expect(removeCalls).toEqual([SLUG_A, SLUG_DRAFT]);
        expect(entries.map((e) => e.slug as string)).toEqual([SLUG_B, SLUG_ARCHIVED]);
    });

    test("an empty selection is a no-op", async () => {
        resetState();
        expect(await decks.removeAll([])).toBe(0);
        expect(removeCalls).toEqual([]);
    });
});
