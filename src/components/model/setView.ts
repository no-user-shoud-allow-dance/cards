import { BOX_COUNT } from "#lib/core/learning/leitner";
import type { EpochMs } from "#lib/core/primitives";
import type { DeckType } from "#lib/core/deck/document";
import type { SetRecord } from "#lib/repositories/setsRepository";
import { boxOfCard } from "#components/model/display";
import type { FlashCard, LoadedDeck } from "#components/model/deckView";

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
    /** Cards (learned + unlearned). */
    count: number;
    learnedCount: number;
    studyTimeMs: number;
    hasErrors: boolean;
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
        count: deck.cards.length,
        learnedCount: deck.cards.filter((card) => boxOfCard(card) === BOX_COUNT).length,
        studyTimeMs: deck.studyTimeMs,
        hasErrors: deck.errors.length > 0,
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
