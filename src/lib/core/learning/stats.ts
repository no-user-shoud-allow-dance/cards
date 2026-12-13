import type { Card, DeckDocument, Tag } from "#lib/core/deck/document";
import { makeBox, BOX_COUNT, type Box } from "#lib/core/learning/leitner";
import type { CardState, DeckState } from "#lib/core/learning/state";
import { makeEpochMs, type EpochMs } from "#lib/core/primitives";
import type { CardId } from "#lib/core/deck/ids";

/**
 * Box distribution: how many of the deck's cards sit in each box
 * 1..BOX_COUNT. Cards without state count as box 1.
 */
export function boxDistribution(cards: Card[], states: Record<string, CardState>): number[] {
    const dist = new Array<number>(BOX_COUNT).fill(0);
    for (const card of cards) {
        const box = states[card.id]?.box ?? 1;
        dist[Math.min(Math.max(box, 1), BOX_COUNT) - 1]!++;
    }
    return dist;
}

/** Weighted learning progress: box 1 = 0 %, box BOX_COUNT = 100 %. */
export function progressRatio(cards: Card[], states: Record<string, CardState>): number {
    if (cards.length === 0) return 0;
    let sum = 0;
    for (const card of cards) {
        const box = states[card.id]?.box ?? 1;
        sum += (box - 1) / (BOX_COUNT - 1);
    }
    return sum / cards.length;
}

export interface TagStats {
    total: number;
    /** Cards in the last box (learned). */
    learned: number;
    /** Cards currently hidden (moon). */
    hidden: number;
}

/** Per-tag aggregates over the deck's cards. */
export function tagStats(doc: DeckDocument, states: DeckState["cards"]): Record<Tag, TagStats> {
    const out: Record<string, TagStats> = {};
    for (const card of doc.cards) {
        for (const tag of card.tags) {
            const entry = (out[tag] ??= { total: 0, learned: 0, hidden: 0 });
            entry.total++;
            if (card.hidden) entry.hidden++;
            if ((states[card.id]?.box ?? 1) >= BOX_COUNT) entry.learned++;
        }
    }
    return out as Record<Tag, TagStats>;
}

/** "18/42 Karten gesehen" — overview progress as a count pair. */
export function overviewProgress(
    state: DeckState,
    cardCount: number
): { seen: number; total: number } {
    let seen = 0;
    for (const card of Object.values(state.cards)) if (card.overviewDone) seen++;
    return { seen: Math.min(seen, cardCount), total: cardCount };
}

// ── Problem cards („Problemkarten") ────────────────────────────────

/**
 * Minimal structural input of one compiled card — the UI's `FlashCard`
 * satisfies it structurally, so core stays free of any view type. The
 * positional `id` IS the UI key (`${deckSlug}/${index}`); `cardId` is
 * the content-hash learning-state key.
 */
export interface FlashCardLike {
    id: string;
    cardId: CardId;
    /** Compiled progress; null when the card was never answered. */
    state: { box: number; lapses: number; lastReviewed: number | null } | null;
}

/** One deck's compiled cards, keyed by their source deck's slug. */
export interface ProblemDeckInput {
    slug: string;
    cards: readonly FlashCardLike[];
}

/** One qualified problem card — the entry of the „Problemkarten" selection. */
export interface ProblemCard {
    /** Source deck — the dispatch target of the remediation session. */
    deckSlug: string;
    /** Content-hash id — the learning state key. */
    cardId: CardId;
    /** Positional id `${deckSlug}/${index}` — the UI key. */
    viewId: string;
    /** Wrong answers total. */
    lapses: number;
    box: Box;
    /** Last answer time; null when never reviewed. */
    lastReviewed: EpochMs | null;
}

/** Two lapses minimum: one wrong answer is a typo, not a problem. */
const PROBLEM_MIN_LAPSES = 2;

/**
 * The cards with the most wrong answers across all decks that are
 * still unlearned (plan #9): `lapses >= 2` and `box < BOX_COUNT` — a
 * fully learned card is not a problem anymore until it demotes, which
 * re-qualifies it automatically. Ordered by lapses desc, recency of
 * the last review as the tie-break; capped (default 20 rows).
 */
export function problemCards(decks: readonly ProblemDeckInput[], cap = 20): ProblemCard[] {
    const selected: ProblemCard[] = [];
    for (const deck of decks) {
        for (const card of deck.cards) {
            const state = card.state;
            if (state === null || state.lapses < PROBLEM_MIN_LAPSES) continue;
            if (state.box >= BOX_COUNT) continue;
            selected.push({
                deckSlug: deck.slug,
                cardId: card.cardId,
                viewId: card.id,
                lapses: state.lapses,
                box: makeBox(state.box),
                lastReviewed: state.lastReviewed === null ? null : makeEpochMs(state.lastReviewed),
            });
        }
    }
    return selected
        .sort((a, b) => b.lapses - a.lapses || (b.lastReviewed ?? -1) - (a.lastReviewed ?? -1))
        .slice(0, Math.max(0, cap));
}
