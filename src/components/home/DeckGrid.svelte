<script lang="ts">
    import DeckCard from "#components/home/DeckCard.svelte";
    import type { DeckInfo } from "#components/model/folderMembers";

    // The one deck grid: the cards + the grid CSS, shared by the home
    // page's folder sections, the folder pages and the special
    // sections' pages. Rows are the facade-compiled deck infos;
    // per-card actions dispatch upward. Pages whose rows can never
    // carry the pin (the special sections) pass no handler; sections
    // that are no drop territory (drafts, archive) pass no drop
    // handler either (#63's D3).
    let {
        decks,
        onTogglePin,
        onDeckDrop,
    }: {
        decks: DeckInfo[];
        onTogglePin?: (slug: string) => void;
        /**
         * Deck-on-deck drops (the home folder sections): the dragged
         * slug plus the target row's — the caller opens the
         * create-set dialog with the pair.
         */
        onDeckDrop?: (source: string, target: string) => void;
    } = $props();
</script>

<div class="deck-grid">
    {#each decks as deck (deck.slug)}
        <DeckCard
            {deck}
            onTogglePin={onTogglePin ? () => onTogglePin?.(deck.slug) : undefined}
            onDeckDrop={onDeckDrop ? (source) => onDeckDrop?.(source, deck.slug) : undefined}
        />
    {/each}
</div>

<style lang="postcss">
    /* H18: the deck grid fills row-wise in reading order — DOM order
       maps left → right, top → bottom. Cards keep their natural
       (possibly different) heights (align-items: start, no stretching);
       3/2/1 columns at 900/540 px. */
    .deck-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        align-items: start;
        gap: 0.8rem;
    }

    @media (max-width: 900px) {
        .deck-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
        }
    }

    @media (max-width: 540px) {
        .deck-grid {
            grid-template-columns: minmax(0, 1fr);
        }
    }
</style>
