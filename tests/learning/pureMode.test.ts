import { describe, expect, test } from "bun:test";
import { makeEpochMs } from "#lib/core/primitives";
import { deckHashFromString } from "#lib/core/deck/hash";
import { makeSlug, type Slug } from "#lib/core/deck/identity";
import { newDeckState, type DeckState } from "#lib/core/learning/state";

/**
 * The store-level pure-mode write (#44 D2): `setPureMode` is
 * three-valued — `false` pins the override instead of deleting it, so
 * an off-toggle sticks against a default-on global setting (the
 * pre-#44 write path deleted the override, making `false` a silent
 * no-op there).
 *
 * The store is a runes module (.svelte.ts): under Bun the Svelte
 * compiler does not run, so `$state` gets the identity polyfill (the
 * pattern of tests/sync/teardown.test.ts) — reactivity is irrelevant,
 * the write under test is imperative. The repository falls back to
 * the memory engine (no DOM under Bun); each test seeds its deck via
 * the store's own merge path, so slugs never collide.
 */
(globalThis as unknown as Record<string, unknown>).$state = (value: unknown) => value;

const { learningStore } = await import("#lib/state/learning.svelte.ts");

/** One fresh slug per test — the store (and its memory repo) is shared. */
function freshSlug(n: number): Slug {
    return makeSlug("0123456789abcdef", `t${n}00`);
}

const hash = deckHashFromString("0123456789abcdef");
const t0 = makeEpochMs(1000);

/** Seeds the deck's state record through the store's own sync-merge path. */
async function seedState(slug: Slug): Promise<DeckState> {
    await learningStore.mergeRemote(slug, newDeckState(hash, t0));
    return learningStore.states[slug]!;
}

describe("learningStore.setPureMode — the three-valued override (#44)", () => {
    test("`false` pins the mode off — a real value, not a delete", async () => {
        const slug = freshSlug(1);
        await seedState(slug);
        await learningStore.setPureMode(slug, false);
        expect(learningStore.states[slug]!.pureMode).toBe(false);
    });

    test("`true` pins the mode on", async () => {
        const slug = freshSlug(2);
        await seedState(slug);
        await learningStore.setPureMode(slug, true);
        expect(learningStore.states[slug]!.pureMode).toBe(true);
    });

    test("writing the already-stored value is a no-op (same record object)", async () => {
        const slug = freshSlug(3);
        await seedState(slug);
        await learningStore.setPureMode(slug, false);
        const written = learningStore.states[slug]!;
        await learningStore.setPureMode(slug, false);
        expect(learningStore.states[slug]).toBe(written);
    });

    test("a toggle is no progress change: updatedAt stays untouched", async () => {
        const slug = freshSlug(4);
        const seeded = await seedState(slug);
        await learningStore.setPureMode(slug, true);
        expect(learningStore.states[slug]!.updatedAt).toBe(seeded.updatedAt);
    });

    test("a deck without a state record silently no-ops", async () => {
        const ghost = freshSlug(5);
        await learningStore.setPureMode(ghost, true);
        expect(learningStore.states[ghost]).toBeUndefined();
    });
});
