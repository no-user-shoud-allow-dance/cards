import { SvelteMap } from "svelte/reactivity";
import { decks } from "#components/model/decks.svelte";
import { displayFront, displayBack } from "#components/model/display";
import { swappedSides } from "#components/model/deckView";
import { handleStudyKeydown, useCardActions } from "#components/composables/useCardActions";
import type { FlashCard, LoadedDeck } from "#components/model/deckView";

export function useOverviewSession(resolveDeck: () => LoadedDeck | null, getSlug: () => string) {
    const deck = $derived(resolveDeck());

    // Reactive deck slug: the page component can be reused for another
    // deck, so the slug is read lazily.
    const slug = $derived(getSlug());

    // Shared card actions (moon, help/mnemonic search).
    const actions = useCardActions(
        () => deck,
        () => slug,
        () => currentCard
    );

    let queue = $state<string[]>([]);
    let index = $state(-1);
    let finished = $state(false);

    // O(1) card lookup by positional id (the pattern of the decks facade).
    const cardsById = $derived(
        deck ? new SvelteMap(deck.cards.map((c): [string, FlashCard] => [c.id, c])) : null
    );

    const currentCard = $derived<FlashCard | null>(
        cardsById && index >= 0 && index < queue.length
            ? (cardsById.get(queue[index]!) ?? null)
            : null
    );

    // Overview follows the deck's learning direction (a deck
    // property, like cram): front/back/image resolve through the
    // swapped view when reversed. Pure mode still does not apply to
    // browsing; display text strips image tokens (the images render
    // separately above the text).
    const deckType = $derived(deck?.deckType ?? "english");

    const reversed = $derived(deck?.reverseEnabled ?? false);

    const displayCard = $derived(
        currentCard ? (reversed ? swappedSides(currentCard) : currentCard) : null
    );

    const frontText = $derived(displayCard ? displayFront(displayCard, false, deckType) : "");

    const backText = $derived(displayCard ? displayBack(displayCard, false) : "");

    // Overview shows both sides at once; the card's image renders once.
    const image = $derived(displayCard?.image);

    // Extras for the card view: context line, tags, moon state.
    const contextText = $derived(currentCard?.context ?? "");

    const tags = $derived(currentCard?.tags ?? []);

    const hidden = $derived(currentCard?.hidden ?? false);

    const totalCards = $derived(deck?.cards.length ?? 0);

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
        if (!deck || deck.cards.length === 0) {
            finished = true;
            return;
        }
        // Overview completion is derived (compiled onto the deck view).
        if (deck.overviewComplete) {
            finished = true;
            return;
        }
        queue = shuffled(deck.cards).map((c) => c.id);
        index = 0;
        finished = false;
    }

    function next(): void {
        if (!deck) return;
        index++;
        if (index >= queue.length) {
            finished = true;
            void decks.markOverviewDoneAll(
                slug,
                deck.cards.map((c) => c.cardId)
            );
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
