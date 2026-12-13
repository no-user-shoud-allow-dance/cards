import { SvelteMap, SvelteSet } from "svelte/reactivity";
import { decks } from "#components/model/decks.svelte";
import {
    displayBack,
    displayFront,
    boxOfCard,
    boxCountsOf,
    computeProgressRatio,
    typedAnswer,
} from "#components/model/display";
import { swappedSides } from "#components/model/deckView";
import { handleStudyKeydown, useCardActions } from "#components/composables/useCardActions";
import { isEditableTarget, isOnControl } from "#components/model/studyActions";
import { BOX_COUNT } from "#lib/core/learning/leitner";
import { diffSpans, gradeTyped, type TypedVerdict } from "#lib/core/learning/compare";
import type { CardId } from "#lib/core/deck/ids";
import type { CardProgress, FlashCard, TypedRevealData } from "#components/model/deckView";
import type { StudySource } from "#components/model/setView";

const MAX_REVIEW_BOX = BOX_COUNT - 1;
const HISTORY_LIMIT = 10;
const RECENT_CARD_COUNT = 2;
// A rapid double submit (Enter held down) must not grade the next card
// with an empty input — submits closer together are ignored.
const SUBMIT_COOLDOWN_MS = 250;

interface UndoEntry {
    /** Content-hash id (learning state key). */
    cardId: CardId;
    /** Positional id `${slug}/${index}` (UI key). */
    viewId: string;
    /** The member deck that owns the card — the undo dispatch target. */
    deckSlug: string;
    /** The card's progress before the answer; null when it had none. */
    prevState: CardProgress | null;
    prevHistory: string[];
}

// Select one uniformly random candidate.
function pickRandom<T>(items: T[]): T | null {
    if (items.length === 0) return null;
    return items[Math.floor(Math.random() * items.length)] ?? null;
}

/** Optional session settings: the tag filter of a tag-filtered run. */
export interface CramSessionOptions {
    /**
     * Lazy getter for the active tag filter (cram URL `?tag=`); null or
     * an empty value means the session covers the whole deck. The URL
     * is an edge, so the value stays a plain string — an unknown or
     * oversized tag simply matches no card.
     */
    tag?: () => string | null;
}

/**
 * Session composables share one shape (the pattern): getter-ized
 * deriveds + action functions, with `handleKeydown` kept in the
 * returned object rather than bound inside — so consumers like
 * `useStudyTime.observe` can rely on it.
 */
export function useCramSession(
    resolveSource: () => StudySource | null,
    options: CramSessionOptions = {}
) {
    const source = $derived(resolveSource());

    // Active tag filter: restricts the queue to the cards carrying the
    // tag. Read lazily so URL changes re-derive everything below.
    const tag = $derived(options.tag?.() || null);

    // Shared card actions (moon, help/mnemonic search); the queue
    // advance after mooning is cram-specific and stays below.
    const actions = useCardActions(
        () => source,
        () => currentCard?.deckSlug ?? "",
        () => currentCard
    );

    // The source (deck or set) arrives fully compiled: per-card progress
    // is on every FlashCard (`card.state`), deck-level values on the source.
    let currentCardId = $state<string | null>(null);
    let history = $state<string[]>([]);
    let undoStack = $state<UndoEntry[]>([]);
    let flipped = $state(false);
    let finished = $state(false);

    // Typing mode („Tippen"): session-scoped toggle, off by default, never
    // persisted. The typed string belongs to the current card; the reveal
    // of a wrong answer outlives the queue advance (the queue moves on
    // with the answer) until Enter dismisses it.
    let typing = $state(false);
    let typedValue = $state("");
    let typedReveal = $state<TypedRevealData | null>(null);
    let lastSubmitAt = 0;

    // Revealing the card is the only condition needed to enable grading.
    const revealed = $derived(flipped);

    // O(1) card lookup by positional id (the pattern of the decks facade).
    const cardsById = $derived(
        source ? new SvelteMap(source.cards.map((c): [string, FlashCard] => [c.id, c])) : null
    );

    const currentCard = $derived<FlashCard | null>(
        cardsById && currentCardId ? (cardsById.get(currentCardId) ?? null) : null
    );

    const currentBox = $derived(currentCard ? boxOfCard(currentCard) : 1);

    const deckType = $derived(source?.deckType ?? "english");

    // Reversed direction is compiled per card (the member deck's flag):
    // front/back/image resolve through the swapped view; context, tags,
    // moon, grading and undo keep using the original card (same ids,
    // same writes). Pure mode is per card too: the member deck's compiled
    // effective value (its kk-state override, else the global default).
    const displayCard = $derived(
        currentCard ? (currentCard.reverseEnabled ? swappedSides(currentCard) : currentCard) : null
    );

    const frontText = $derived(
        displayCard ? displayFront(displayCard, displayCard.pureModeEnabled, deckType) : ""
    );

    const backText = $derived(
        displayCard ? displayBack(displayCard, displayCard.pureModeEnabled) : ""
    );

    // The card's image (trailing `![alt](url)` field) renders on both
    // faces of the flashcard.
    const image = $derived(displayCard?.image);

    // Mooned cards (trailing `*`) are skipped by every review queue; an
    // active tag filter restricts the queue to that tag's cards.
    const visibleCards = $derived(
        source
            ? source.cards.filter((card) => !card.hidden && (!tag || card.tags.includes(tag)))
            : []
    );

    const totalCards = $derived(visibleCards.length);

    // Context line (`::` field) shown under the answer; already markup.
    const contextText = $derived(currentCard?.context ?? "");

    const currentHidden = $derived(currentCard?.hidden ?? false);

    const learnedCount = $derived(
        visibleCards.filter((card) => boxOfCard(card) === BOX_COUNT).length
    );

    const boxCounts = $derived(boxCountsOf(visibleCards));

    // Weighted progress: each card contributes (box - 1) / (BOX_COUNT - 1),
    // so box 1 = 0 % and box BOX_COUNT = 100 %. Averaged across all cards.
    const progressRatio = $derived(computeProgressRatio(visibleCards));

    function pickNext(excludedIds: ReadonlySet<string>): FlashCard | null {
        const cards = visibleCards;

        const candidatesByBox: FlashCard[][] = Array.from({ length: MAX_REVIEW_BOX }, () => []);

        // Group cards by their current learning box.
        for (const card of cards) {
            const box = boxOfCard(card);
            if (box >= 1 && box <= MAX_REVIEW_BOX) {
                candidatesByBox[box - 1]!.push(card);
            }
        }

        // Prefer the lowest non-empty box, excluding recently seen cards.
        for (const candidates of candidatesByBox) {
            const available = candidates.filter((card) => !excludedIds.has(card.id));
            const next = pickRandom(available);
            if (next) return next;
        }

        // If necessary, allow recently seen cards again.
        for (const candidates of candidatesByBox) {
            const next = pickRandom(candidates);
            if (next) return next;
        }

        return null;
    }

    function resetCardView(): void {
        flipped = false;
    }

    function toggleFlip(): void {
        // In typing mode there is nothing to flip — the answer must stay
        // hidden until it is typed.
        if (!currentCard || typing) return;
        flipped = !flipped;
    }

    // ── Typing mode ────────────────────────────────────────────────

    /** Clears the typed string and the pending wrong-answer reveal. */
    function clearTyped(): void {
        typedValue = "";
        typedReveal = null;
    }

    /** The input's binding target (the session owns the typed string). */
    function setTyped(value: string): void {
        typedValue = value;
    }

    /**
     * Toggles typing mode. Session-scoped only — no persistence. The
     * current card returns to the unflipped prompt state either way (a
     * revealed card must never be typed at), and queue/progress are
     * untouched.
     */
    function toggleTyping(): void {
        typing = !typing;
        clearTyped();
        resetCardView();
    }

    /**
     * Grades the typed answer and advances like a flip-mode grade: the
     * verdict banner is the caller's business (flash + toast), a wrong
     * answer additionally leaves the reveal up until Enter dismisses it.
     * Returns null when there is nothing to grade.
     */
    function submitTyped(): TypedVerdict | null {
        if (!typing || !currentCard || !displayCard) return null;
        const now = Date.now();
        if (now - lastSubmitAt < SUBMIT_COOLDOWN_MS) return null;
        lastSubmitAt = now;

        const expected = typedAnswer(displayCard);
        const verdict = gradeTyped(expected, typedValue, deckType);
        if (verdict === "wrong") {
            typedReveal = {
                prompt: frontText,
                answer: expected,
                spans: diffSpans(expected, typedValue),
            };
        }
        typedValue = "";
        answer(verdict !== "wrong");
        return verdict;
    }

    /** Enter after the wrong-answer reveal: back to the (already current) next card. */
    function dismissTyped(): void {
        typedReveal = null;
    }

    /**
     * While typing mode is on, the window handler knows only Enter/Space
     * (submit, or continue while the reveal is up) and Escape (clear the
     * input). The grading keys W/R would grade a card the learner has not
     * answered (D6), and the search keys H/M would leak the answer of an
     * ungraded card — flip mode gates them on the revealed state.
     */
    function handleTypingKeydown(event: KeyboardEvent): void {
        if (!currentCard && !typedReveal) return;
        if (isEditableTarget(event.target)) return; // the input handles its own keys
        if (event.key === "Escape") {
            event.preventDefault();
            clearTyped();
            return;
        }
        if (event.key !== "Enter" && event.code !== "Space") return;
        if (isOnControl(event.target)) return; // native activation wins
        event.preventDefault();
        // Through the session object so a window-level submit runs the
        // same (wrapped) entry point as the input's Enter key.
        if (typedReveal) session.dismissTyped();
        else session.submitTyped();
    }

    function start(): void {
        if (!source) return;
        clearTyped();
        if (visibleCards.length === 0) {
            // An exhausted tag filter (unknown tag, or all of its cards
            // mooned) completes instantly — SessionComplete shows the
            // empty variant. Unfiltered decks keep the early return;
            // the page's empty state takes over.
            if (tag) {
                currentCardId = null;
                history = [];
                undoStack = [];
                finished = true;
                resetCardView();
            }
            return;
        }

        const first = pickNext(new SvelteSet());

        currentCardId = first?.id ?? null;
        history = first ? [first.id] : [];
        undoStack = [];
        finished = !first;
        resetCardView();
    }

    function answer(correct: boolean): void {
        if (!currentCardId || !source || !currentCard) return;

        const cardId = currentCard.cardId;
        // Snapshot from the compiled card view: the exact progress
        // before this answer (null when the card had none) — undo
        // restores it through the facade.
        const prevState = currentCard.state;
        const prevHistory = [...history];

        // Dispatch keyed by the card's own deck — set queues interleave
        // members, so the source slug must never be the write target.
        void decks.answer(currentCard.deckSlug, cardId, correct);

        undoStack = [
            ...undoStack,
            {
                cardId,
                viewId: currentCardId,
                deckSlug: currentCard.deckSlug,
                prevState,
                prevHistory,
            },
        ];

        const excludedIds = new SvelteSet(history.slice(0, RECENT_CARD_COUNT));
        const nextCard = pickNext(excludedIds);

        resetCardView();

        if (!nextCard) {
            currentCardId = null;
            finished = true;
            return;
        }

        currentCardId = nextCard.id;
        history = [nextCard.id, ...prevHistory].slice(0, HISTORY_LIMIT);
        finished = false;
    }

    function undo(): void {
        const entry = undoStack.at(-1);
        if (!entry || !source) return;

        void decks.restoreCard(entry.deckSlug, entry.cardId, entry.prevState);

        currentCardId = entry.viewId;
        history = entry.prevHistory;
        undoStack = undoStack.slice(0, -1);

        clearTyped();
        resetCardView();
        finished = false;
    }

    /**
     * Moon button: flips the card's `hidden` flag in the deck document (via
     * the store, so the raw markdown stays inside storage) and advances the
     * queue without grading, because the card just left it.
     */
    async function moonCurrent(): Promise<void> {
        if (!source || !currentCardId) return;
        await actions.moonCurrent();
        clearTyped();

        const excludedIds = new SvelteSet(history.slice(0, RECENT_CARD_COUNT));
        const nextCard = pickNext(excludedIds);

        resetCardView();

        if (!nextCard) {
            currentCardId = null;
            finished = true;
            return;
        }

        currentCardId = nextCard.id;
        history = [nextCard.id, ...history].slice(0, HISTORY_LIMIT);
        finished = false;
    }

    function handleKeydown(event: KeyboardEvent): void {
        if (typing) {
            handleTypingKeydown(event);
            return;
        }
        handleStudyKeydown(event, {
            currentCard,
            revealed,
            space: toggleFlip,
            wrong: () => answer(false),
            right: () => answer(true),
            help: actions.openHelpSearch,
            mnemonic: actions.openMnemonicSearch,
        });
    }

    const session = {
        // State
        get currentCardId() {
            return currentCardId;
        },
        get history() {
            return history;
        },
        get undoStack() {
            return undoStack;
        },
        get flipped() {
            return flipped;
        },
        get finished() {
            return finished;
        },
        /** Typing mode is on (the session-scoped „Tippen" toggle). */
        get typing() {
            return typing;
        },
        /** The string typed for the current card (the input's value). */
        get typedValue() {
            return typedValue;
        },
        /** The pending wrong-answer reveal, or null. */
        get typedReveal() {
            return typedReveal;
        },
        // Derived
        /** The active tag filter of the run; null = the whole deck. */
        get tag() {
            return tag;
        },
        get revealed() {
            return revealed;
        },
        get currentCard() {
            return currentCard;
        },
        get currentBox() {
            return currentBox;
        },
        get frontText() {
            return frontText;
        },
        get backText() {
            return backText;
        },
        get image() {
            return image;
        },
        get contextText() {
            return contextText;
        },
        get currentHidden() {
            return currentHidden;
        },
        get totalCards() {
            return totalCards;
        },
        get learnedCount() {
            return learnedCount;
        },
        get boxCounts() {
            return boxCounts;
        },
        get progressRatio() {
            return progressRatio;
        },
        // Constants
        BOX_COUNT,
        // Actions
        start,
        toggleFlip,
        answer,
        undo,
        moonCurrent,
        setTyped,
        clearTyped,
        toggleTyping,
        submitTyped,
        dismissTyped,
        openHelpSearch: actions.openHelpSearch,
        openMnemonicSearch: actions.openMnemonicSearch,
        handleKeydown,
    };

    return session;
}
