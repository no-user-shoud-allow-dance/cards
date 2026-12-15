import { afterAll, describe, expect, test } from "bun:test";
import { makeEpochMs } from "#lib/core/primitives";
import { makeRawMarkdown, parse, parseCardLine } from "#lib/core/deck/parse";
import { serializeCard } from "#lib/core/deck/serialize";
import { makeSlug } from "#lib/core/deck/identity";
import { ErrorCode } from "#lib/core/errors";
import { de } from "#messages/languages/de";
import type { DeckEntry } from "#lib/repositories/decksRepository";

/**
 * The quick-edit write seam (#62): `decks.updateCard` re-parses the
 * edited line through the card-line grammar, replaces
 * `doc.cards[index]` and writes through `deckStore.put` — the moon's
 * seam. Invalid lines never persist (the mapped German sentences
 * return to the caller); an out-of-range index no-ops with no write.
 *
 * The facade is a runes module (.svelte.ts): under Bun the Svelte
 * compiler does not run, so `$state`/`$derived` get identity polyfills
 * (the pattern of tests/components/setsFacade.test.ts). The identity
 * `$derived` snapshots at construction make the ORDER matter for the
 * view maps: the entry is seeded through the REAL deck store before
 * the facade module is first imported (the write seams read the store
 * live via `#entryOf`). The real stores are used on purpose —
 * Bun runs every test file in one process, so `mock.module` here
 * would leak the stub into `src/lib/sync/peer.ts` and break the sync
 * suites; `afterAll` removes the seed so later suites start clean.
 */
(globalThis as unknown as Record<string, unknown>).$state = (value: unknown) => value;
(globalThis as unknown as Record<string, unknown>).$derived = (value: unknown) => value;

const SLUG = makeSlug("0123456789abcdef", "ab12");
const UNKNOWN_SLUG = makeSlug("ffffffffffffffff", "ff99");
const RAW = "# Verben\namo - lieben :: ich liebe dich #verb *\nb - c\n";

const entry: DeckEntry = {
    slug: SLUG,
    createdAt: makeEpochMs(0),
    doc: parse(makeRawMarkdown(RAW)),
};

// Seed the store through its public put (memory engine under Bun),
// THEN import the facade — its derived maps snapshot the entry.
const { deckStore } = await import("#lib/state/decks.svelte.ts");
await deckStore.init();
await deckStore.put(entry);
const { decks } = await import("#components/model/decks.svelte.ts");

/** The repository's current view of the seeded deck (the last write). */
function storedCards(): DeckEntry["doc"]["cards"] {
    const stored = deckStore.entries.find((e) => e.slug === SLUG);
    if (!stored) throw new Error("the seeded deck left the store mid-test");
    return stored.doc.cards;
}

/** The stored cards' canonical lines — the repo view, for no-write checks. */
function storedLines(): string[] {
    return storedCards().map((card) => serializeCard(card));
}

afterAll(async () => {
    // Leave the shared store as it was found — later suites (the sync
    // teardown) count the records the exchanges write.
    await deckStore.remove(SLUG);
});

// The read suite runs first: the updateCard tests below mutate the
// shared store (one seeded world, declaration order is load-bearing).
describe("decks.cardLine — the dialog's input pre-fill (#62)", () => {
    test("returns the canonical line of the stored card", () => {
        expect(decks.cardLine(SLUG, 0)).toBe(serializeCard(entry.doc.cards[0]!));
        expect(decks.cardLine(SLUG, 1)).toBe(serializeCard(entry.doc.cards[1]!));
    });

    test("null for unknown slug or index", () => {
        expect(decks.cardLine(SLUG, 2)).toBeNull();
        expect(decks.cardLine(UNKNOWN_SLUG as string, 0)).toBeNull();
    });
});

describe("decks.updateCard — the quick-edit write seam (#62)", () => {
    test("replaces doc.cards[index] with the parsed card, written via put", async () => {
        const line = "novus - neu :: frisch #neu";
        const errors = await decks.updateCard(SLUG, 1, line);
        expect(errors).toEqual([]);
        const cards = storedCards();
        expect(cards).toHaveLength(2);
        expect(cards[0]).toEqual(entry.doc.cards[0]);
        expect(cards[1]).toEqual(parseCardLine(line).card);
    });

    test("an invalid line returns the mapped sentence, nothing persists", async () => {
        const before = storedLines();
        const errors = await decks.updateCard(SLUG, 0, "kein trenner");
        expect(errors).toEqual([de.errors[ErrorCode.PARSE_MISSING_SEPARATOR]]);
        expect(storedLines()).toEqual(before);
    });

    test("out-of-range index and unknown slug no-op with no write", async () => {
        const before = storedLines();
        expect(await decks.updateCard(SLUG, 2, "a - b")).toEqual([]);
        expect(await decks.updateCard(SLUG, -1, "a - b")).toEqual([]);
        expect(await decks.updateCard(UNKNOWN_SLUG as string, 0, "a - b")).toEqual([]);
        expect(storedLines()).toEqual(before);
    });

    test("the moon marker travels verbatim — the line is the truth", async () => {
        const line = decks.cardLine(SLUG, 0);
        expect(line).toBe("amo - lieben :: ich liebe dich #verb *");
        // Editing around the trailing `*` (here: removing it) keeps the
        // content CardId — the moon is not part of the hash.
        await decks.updateCard(SLUG, 0, line!.slice(0, -2));
        const card = storedCards()[0]!;
        expect(card.hidden).toBe(false);
        expect(card.id).toBe(entry.doc.cards[0]!.id);
    });

    test("editing content mints a fresh CardId — the progress starts fresh", async () => {
        await decks.updateCard(SLUG, 0, "amo alius - lieben");
        expect(storedCards()[0]!.id).not.toBe(entry.doc.cards[0]!.id);
    });
});
