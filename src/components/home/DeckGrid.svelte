<script lang="ts">
    import DeckCard from "#components/home/DeckCard.svelte";
    import type { DeckInfo } from "#components/model/folderMembers";

    // The one deck grid: the cards + the grid CSS, shared by the home
    // page's folder sections and the folder pages. Rows are the
    // facade-compiled deck infos; per-card actions dispatch upward.
    let {
        decks,
        onTogglePin,
    }: {
        decks: DeckInfo[];
        onTogglePin: (slug: string) => void;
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
            onTogglePin={() => onTogglePin(deck.slug)}
        />
    {/each}
</div>

<style lang="postcss">
    /* Gallery instead of a grid: CSS columns place the cards in three
       masonry columns; each card keeps its natural (possibly different)
       height and rows never align across columns. Cards are child
       component roots, hence the anchored :global. */
    .deck-grid {
        columns: 3;
        column-gap: 0.8rem;

        & :global(.deck-card) {
            break-inside: avoid;
            margin-bottom: 0.8rem;
        }
    }

    @media (max-width: 900px) {
        .deck-grid {
            columns: 2;
        }
    }

    @media (max-width: 540px) {
        .deck-grid {
            columns: 1;
        }
    }
</style>
