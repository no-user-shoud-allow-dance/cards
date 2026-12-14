import { BOX_COUNT } from "#lib/core/learning/leitner";
import { blocksSetMembership, firstSimpleFolder, FOLDER_DEFAULT } from "#lib/core/deck/identity";
import type { CardId } from "#lib/core/deck/ids";
import type { EpochMs } from "#lib/core/primitives";
import type { DeckType } from "#lib/core/deck/document";
import type { SetRecord } from "#lib/repositories/setsRepository";
import { boxOfCard } from "#components/model/display";
import type { FlashCard, LoadedDeck } from "#components/model/deckView";
import type { SetPickerRow } from "#components/model/sets.svelte";

/**
 * View model for sets — the compiled counterpart of `LoadedDeck`. A set
 * is a pure view over existing decks: `compileLoadedSet` receives the
 * set record plus its EXISTING member decks (the facade resolves the
 * stored slugs, so ghost slugs of deleted decks are filtered upstream)
 * and concatenates their compiled cards in member order. The deck type
 * is derived from the first member — the facade only ever passes
 * single-type members (the set's type lock), never stored. Every
 * learning value stays per deck: the aggregates here are sums, the
 * per-card progress is the members' own.
 */

/** One member deck of a compiled set, for the set page's member list. */
export interface SetDeckSummary {
    slug: string;
    name: string;
    /**
     * The member's first simple folder (»Eigene« fallback) — the member
     * row's folder link (#52). Defense only: members always carry a
     * simple folder (the facade admits non-draft decks only).
     */
    folder: string;
    /** Cards (learned + unlearned). */
    count: number;
    learnedCount: number;
    studyTimeMs: number;
    hasErrors: boolean;
    /**
     * The member's compiled effective pure mode (its own override or
     * the global default) — the set switch's aggregate derives from
     * this, display stays per card.
     */
    pureModeEnabled: boolean;
}

/** A set joined with its member decks — the shape study sessions consume. */
export interface LoadedSet {
    slug: string;
    name: string;
    /** Derived from the first existing member; undefined for an empty set. */
    deckType: DeckType | undefined;
    /** All member cards concatenated in member order, hidden ones included. */
    cards: FlashCard[];
    decks: SetDeckSummary[];
    learnedCount: number;
    totalCount: number;
    /** Sum over the member decks' study times. */
    studyTimeMs: number;
    /** Every card was seen in overview mode (derived, never stored). */
    overviewComplete: boolean;
    hasProgress: boolean;
}

/** What the two study sessions study: one deck, or one set of decks. */
export type StudySource = LoadedDeck | LoadedSet;

/**
 * The hero's dispatch seam: only a compiled set carries its member
 * summaries on `decks` — a `LoadedDeck` has no such field.
 */
export function isLoadedSet(source: StudySource): source is LoadedSet {
    return "decks" in source;
}

/**
 * The set's learning-write targets: one `[slug, cardIds]` pair per
 * member deck, in pick order. Ghost slugs — deleted decks, or members
 * that moved into the drafts or archive folder (`#drafts`/`#archive`)
 * — resolve to nothing and drop out, and members without cards have
 * nothing to write. `undefined` (an unknown set slug) and a memberless
 * record yield no targets, so the facade's write is a no-op then.
 */
export function memberWriteTargets(
    record: SetRecord | undefined,
    loadDeck: (slug: string) => LoadedDeck | null
): [string, CardId[]][] {
    if (!record) return [];
    const targets: [string, CardId[]][] = [];
    for (const slug of record.deckSlugs) {
        const member = loadDeck(slug);
        if (!member || blocksSetMembership(member.folders)) continue;
        const cardIds = member.cards.map((card) => card.cardId);
        if (cardIds.length > 0) targets.push([member.slug, cardIds]);
    }
    return targets;
}

/**
 * Compiles a set record with its existing member decks into a
 * `LoadedSet`. Members arrive in pick order, already filtered to
 * existing decks and a single deck type (facade invariants — the type
 * is derived here, never stored).
 */
export function compileLoadedSet(record: SetRecord, memberDecks: LoadedDeck[]): LoadedSet {
    const cards = memberDecks.flatMap((deck) => deck.cards);
    const decks: SetDeckSummary[] = memberDecks.map((deck) => ({
        slug: deck.slug,
        name: deck.name,
        folder: firstSimpleFolder(deck.folders) ?? FOLDER_DEFAULT,
        count: deck.cards.length,
        learnedCount: deck.cards.filter((card) => boxOfCard(card) === BOX_COUNT).length,
        studyTimeMs: deck.studyTimeMs,
        hasErrors: deck.errors.length > 0,
        pureModeEnabled: deck.pureModeEnabled,
    }));
    return {
        slug: record.slug,
        name: record.name,
        deckType: memberDecks[0]?.deckType,
        cards,
        decks,
        learnedCount: cards.filter((card) => boxOfCard(card) === BOX_COUNT).length,
        totalCount: cards.length,
        studyTimeMs: memberDecks.reduce((sum, deck) => sum + deck.studyTimeMs, 0),
        // An empty set is never complete — same as a deck without a state record.
        overviewComplete: cards.length > 0 && cards.every((card) => card.state?.overviewDone),
        hasProgress: cards.some((card) => card.state !== null),
    };
}

/** One home-section list item — the compiled set reduced to card shape. */
export interface SetListItem {
    slug: string;
    name: string;
    deckCount: number;
    cardCount: number;
    learnedCount: number;
    totalCount: number;
    /** Derived from the first member; undefined for an empty set. */
    deckType: DeckType | undefined;
    /** The set record's creation time (the recency tie-break). */
    createdAt: EpochMs;
}

/**
 * Reduces a compiled set plus its record to a home-section list item —
 * a pure mapping so the facade getter stays a thin loop over it.
 */
export function toSetListItem(record: SetRecord, set: LoadedSet): SetListItem {
    return {
        slug: set.slug,
        name: set.name,
        deckCount: set.decks.length,
        cardCount: set.cards.length,
        learnedCount: set.learnedCount,
        totalCount: set.totalCount,
        deckType: set.deckType,
        createdAt: record.createdAt,
    };
}

/** One picker folder group: the heading label plus its rows. */
export interface SetPickerGroup {
    folder: string;
    rows: SetPickerRow[];
}

/** The set page's two collapsible sections (#56). */
export type SetSectionName = "members" | "picker";

/**
 * The kk-folders expansion key of one set-page section — the same
 * record the home page's folder sections persist under, so both reuse
 * the store's unknown-key-means-closed default. Slugs are stable
 * (renames change only the name), so keys never churn.
 */
export function setSectionKey(slug: string, section: SetSectionName): string {
    return `set:${slug}:${section}`;
}

/**
 * Groups the picker's rows under their folder headings (#49) — pure
 * presentation, so the flat rows stay the facade's contract and both
 * picker surfaces get the groups for free. Folder keys are
 * locale-sorted (home-page parity); the within-group order (the
 * facade's newest-first) is preserved, and locked-out or checked rows
 * stay in their folder group. An empty folder label can never become
 * a heading: the facade never produces one (»Eigene« fallback), and
 * the helper defends anyway.
 */
export function groupRowsByFolder(rows: readonly SetPickerRow[]): SetPickerGroup[] {
    const groups = new Map<string, SetPickerRow[]>();
    for (const row of rows) {
        const folder = row.folder || FOLDER_DEFAULT;
        const list = groups.get(folder) ?? [];
        list.push(row);
        groups.set(folder, list);
    }
    return [...groups.entries()]
        .map(([folder, groupRows]) => ({ folder, rows: groupRows }))
        .sort((a, b) => a.folder.localeCompare(b.folder));
}
