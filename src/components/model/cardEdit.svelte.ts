import { dialogStore } from "#lib/state/dialog.svelte";

/**
 * The quick-edit dialog's open state (#62): CardEditDialog is mounted
 * once app-wide (the DialogHost family) and renders exactly this
 * store's target — six hosting surfaces (deck page, set page, the
 * four session pages) share one instance instead of per-page markup.
 * Not persisted: the dialog lives and dies within one page session.
 *
 * The target is the write seam of the moon pattern — the deck that
 * owns the card (the member deck in set contexts, #43's seam) plus
 * the card's positional index, extracted from the view id's tail
 * (`${slug}/${index}`).
 */

/** The card under edit: its deck and its position inside that deck. */
export interface CardEditTarget {
    /** The deck that owns the card — the write target. */
    slug: string;
    /** Positional index of the card inside the deck. */
    index: number;
}

/** What every hosting surface passes: the card's positional view id. */
export interface CardEditCardRef {
    /** Positional view id `${slug}/${index}` — the index's source. */
    id: string;
}

class CardEditStore {
    target = $state<CardEditTarget | null>(null);

    /**
     * Opens the dialog on one card. The slug is the write target —
     * set surfaces pass the card's member deck (`card.deckSlug`), deck
     * surfaces their own slug.
     */
    open(slug: string, card: CardEditCardRef): void {
        const index = Number(card.id.split("/").pop());
        if (!slug || !Number.isInteger(index) || index < 0) return;
        // One modal at a time (#62 D6): a pending confirm dialog yields.
        dialogStore.cancel();
        this.target = { slug, index };
    }

    /** Closes the dialog — save and cancel both end here. */
    close(): void {
        this.target = null;
    }
}

export const cardEditStore = new CardEditStore();
