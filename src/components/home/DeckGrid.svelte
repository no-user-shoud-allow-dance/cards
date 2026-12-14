<script lang="ts">
    import DeckCard from "#components/home/DeckCard.svelte";
    import type { DeckInfo } from "#components/model/folderMembers";

    // The one deck grid: the cards + the grid CSS, shared by the home
    // page's folder sections, the folder pages and the special
    // sections' pages. Rows are the facade-compiled deck infos;
    // per-card actions dispatch upward. Pages whose rows can never
    // carry the pin (the special sections) pass no handler.
    let {
        decks,
        onTogglePin,
    }: {
        decks: DeckInfo[];
        onTogglePin?: (slug: string) => void;
    } = $props();
</script>

<div class="deck-grid">
    {#each decks as deck (deck.slug)}
        <DeckCard
            slug={deck.slug}
            name={deck.name}
            count={deck.count}
            deckType={deck.deckType}
            pinned={deck.pinned}
            excluded={deck.excluded}
            draft={deck.draft}
            archived={deck.archived}
            onTogglePin={onTogglePin ? () => onTogglePin?.(deck.slug) : undefined}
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
