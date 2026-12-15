import { decks } from "#components/model/decks.svelte";
import {
    gradingKeyOf,
    isEditableTarget,
    isOnControl,
    type KeyEventLike,
} from "#components/model/studyActions";
import type { FlashCard } from "#components/model/deckView";

/**
 * The card actions shared by the study sessions (cram + overview):
 * moon the current card. Everything is read lazily through getters, so
 * the composable itself needs no runes. The moon slug is always the
 * card's own deck. The queue advance after mooning stays in the cram
 * session — the overview is not a review queue and keeps the card.
 */
export function useCardActions(getSlug: () => string, getCurrentCard: () => FlashCard | null) {
    /**
     * Moon button: flips the card's `hidden` flag in the deck document
     * (via the store, so the raw markdown stays inside storage).
     */
    async function moonCurrent(): Promise<void> {
        const card = getCurrentCard();
        if (!card) return;
        await decks.toggleCardHidden(getSlug(), card.id);
    }

    return { moonCurrent };
}

/** Keymap for handleStudyKeydown: the session-specific actions per key. */
export interface StudyKeymap {
    /** No current card → the event is ignored entirely. */
    currentCard: FlashCard | null;
    /** Grading keys only act when the card is revealed (cram). Default: true. */
    revealed?: boolean;
    /** Space action: flip (cram) or next (overview). */
    space: () => void;
    /** Extra navigation key (overview: ArrowRight). */
    arrowRight?: () => void;
    wrong?: () => void;
    right?: () => void;
}

/** A study keydown the shared surface may prevent — real `KeyboardEvent`s
 * satisfy this structural view; tests build fakes (bun has no DOM).
 */
export interface PreventableKeyEvent extends KeyEventLike {
    preventDefault(): void;
}

/**
 * Shared keydown surface of the study sessions: ignores typing and
 * native control activation, maps Space (and optionally ArrowRight),
 * and gates the grading keys on the revealed state. The grading
 * dispatch goes through the pure `gradingKeyOf` matcher (position or
 * label — every keyboard layout, plan #57). The queue logic behind
 * the actions stays in the sessions.
 */
export function handleStudyKeydown(event: PreventableKeyEvent, keymap: StudyKeymap): void {
    if (!keymap.currentCard) return;

    // Do not intercept typing or native keyboard activation.
    if (isEditableTarget(event.target)) return;

    if (event.code === "Space") {
        if (isOnControl(event.target)) return;
        event.preventDefault();
        keymap.space();
        return;
    }

    if (event.key === "ArrowRight" && keymap.arrowRight) {
        event.preventDefault();
        keymap.arrowRight();
        return;
    }

    if (keymap.revealed === false) return;

    const grading = gradingKeyOf(event);
    if (grading === "wrong" && keymap.wrong) {
        event.preventDefault();
        keymap.wrong();
    } else if (grading === "right" && keymap.right) {
        event.preventDefault();
        keymap.right();
    }
}
