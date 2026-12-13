import { SvelteMap } from "svelte/reactivity";
import { decks } from "#components/model/decks.svelte";
import type { CardId } from "#lib/core/deck/ids";
import { displayFront, displayBack } from "#components/model/display";
import { swappedSides } from "#components/model/deckView";
import { handleStudyKeydown, useCardActions } from "#components/composables/useCardActions";
import type { FlashCard } from "#components/model/deckView";
import type { StudySource } from "#components/model/setView";

export function useOverviewSession(resolveSource: () => StudySource | null, getSlug: () => string) {
    const source = $derived(resolveSource());

    // Reactive moon-slug: the card's own deck (sets interleave members),
    // read lazily so the page can reuse the session for another source.
    const slug = $derived(getSlug());

    // Shared card actions (moon, help/mnemonic search). The moon slug is
    // the caller's getter — the current card's deck on set pages.
    const actions = useCardActions(
        () => source,
        () => slug,
        () => currentCard
    );

    let queue = $state<string[]>([]);
    let index = $state(-1);
    let finished = $state(false);

    // O(1) card lookup by positional id (the pattern of the decks facade).
    const cardsById = $derived(
        source ? new SvelteMap(source.cards.map((c): [string, FlashCard] => [c.id, c])) : null
    );

    const currentCard = $derived<FlashCard | null>(
        cardsById && index >= 0 && index < queue.length
            ? (cardsById.get(queue[index]!) ?? null)
            : null
    );

    // Overview follows the card's member-deck learning direction (a deck
    // property, like cram): front/back/image resolve through the swapped
    // view when reversed. Pure mode still does not apply to browsing —
    // display text strips image tokens (the images render separately
    // above the text).
    const deckType = $derived(source?.deckType ?? "english");

    const displayCard = $derived(
        currentCard ? (currentCard.reverseEnabled ? swappedSides(currentCard) : currentCard) : null
    );

    const frontText = $derived(displayCard ? displayFront(displayCard, false, deckType) : "");

    const backText = $derived(displayCard ? displayBack(displayCard, false) : "");

    // Overview shows both sides at once; the card's image renders once.
    const image = $derived(displayCard?.image);

    // Extras for the card view: context line, tags, moon state.
    const contextText = $derived(currentCard?.context ?? "");

    const tags = $derived(currentCard?.tags ?? []);

    const hidden = $derived(currentCard?.hidden ?? false);

    const totalCards = $derived(source?.cards.length ?? 0);

    // Cards seen so far, capped at the deck size.
    const seenCount = $derived(Math.min(index + 1, totalCards));

    const progressRatio = $derived(totalCards > 0 ? seenCount / totalCards : 0);

    const canGoBack = $derived(index > 0);

    /** Fisher-Yates shuffle — a uniform permutation (the old
        `sort(() => Math.random() - 0.5)` was biased and not uniform). */
    function shuffled<T>(items: T[]): T[] {
        const out = [...items];
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [out[i], out[j]] = [out[j]!, out[i]!];
        }
        return out;
    }

    function start(): void {
        if (!source || source.cards.length === 0) {
            finished = true;
            return;
        }
        // Overview completion is derived (compiled onto the source view).
        if (source.overviewComplete) {
            finished = true;
            return;
        }
        queue = shuffled(source.cards).map((c) => c.id);
        index = 0;
        finished = false;
    }

    /**
     * Groups the queue's content-hash ids by the deck each card belongs
     * to — one markOverviewDoneAll write per deck, so a set's completion
     * lands in every member's own kk-state record.
     */
    function markQueueDone(): void {
        const idsByDeck = new SvelteMap<string, CardId[]>();
        for (const id of queue) {
            const card = cardsById?.get(id);
            if (!card) continue;
            const list = idsByDeck.get(card.deckSlug) ?? [];
            list.push(card.cardId);
            idsByDeck.set(card.deckSlug, list);
        }
        for (const [deckSlug, cardIds] of idsByDeck) {
            void decks.markOverviewDoneAll(deckSlug, cardIds);
        }
    }

    function next(): void {
        if (!source) return;
        index++;
        if (index >= queue.length) {
            finished = true;
            markQueueDone();
        }
    }

    function goBack(): void {
        if (index <= 0) return;
        index--;
    }

    function handleKeydown(event: KeyboardEvent): void {
        handleStudyKeydown(event, {
            currentCard,
            space: next,
            arrowRight: next,
            help: actions.openHelpSearch,
            mnemonic: actions.openMnemonicSearch,
        });
    }

    return {
        get currentCard() {
            return currentCard;
        },
        get currentCardId() {
            return currentCard?.id ?? null;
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
        get tags() {
            return tags;
        },
        get hidden() {
            return hidden;
        },
        get finished() {
            return finished;
        },
        get totalCards() {
            return totalCards;
        },
        get seenCount() {
            return seenCount;
        },
        get progressRatio() {
            return progressRatio;
        },
        get canGoBack() {
            return canGoBack;
        },
        start,
        next,
        goBack,
        // The overview is not a review queue: mooning only flips the
        // marker, the card stays in the queue — so the shared action
        // without a queue advance is exactly right here.
        moonCurrent: actions.moonCurrent,
        openHelpSearch: actions.openHelpSearch,
        openMnemonicSearch: actions.openMnemonicSearch,
        handleKeydown,
    };
}
