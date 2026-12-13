<script lang="ts">
    import { resolve } from "$app/paths";
    import Card from "#components/shared/ui/Card.svelte";
    import ProgressBar from "#components/shared/ui/ProgressBar.svelte";
    import LanguageIcon from "#components/icons/LanguageIcon.svelte";
    import type { SetListItem } from "#components/model/sets.svelte";
    import { UI } from "#messages/locale.svelte";

    let { item }: { item: SetListItem } = $props();

    // Aggregated progress: learned cards over all member cards.
    const ratio = $derived(item.totalCount > 0 ? item.learnedCount / item.totalCount : 0);
</script>

<Card
    href={resolve("/sets/[slug]", { slug: item.slug })}
    linkLabel={item.name}
    hover
    padding="md"
    class="set-card"
>
    <div class="set-body">
        <span class="set-name">{item.name}</span>
        {#if item.deckType}
            <span class="set-meta">
                <LanguageIcon type={item.deckType} />
                {UI.deckTypeLabel(item.deckType)}
            </span>
        {/if}
        <span class="set-count">{UI.setDeckCount(item.deckCount)}</span>
        <span class="set-cards" class:empty={item.cardCount === 0}>
            {UI.countCards(item.cardCount)}
        </span>
        <span class="set-progress">
            <ProgressBar {ratio} />
        </span>
    </div>
</Card>

<style lang="postcss">
    /* Card provides border, radius, bg, shadow, hover, padding. The
       layout mirrors DeckCard: title row, type line, then the counts and
       the aggregated progress bar on the card floor. */
    .set-body {
        display: grid;
        grid-template-columns: 1fr auto;
        grid-template-areas:
            "name name"
            "meta meta"
            "count cards"
            "progress progress";
        grid-template-rows: auto auto 1fr auto;
        align-items: center;

        column-gap: 0.6rem;
        row-gap: 0.3rem;
    }

    /* H7: names take the serif — like the deck cards' titles. */
    .set-name {
        grid-area: name;
        hyphens: auto;
        overflow-wrap: break-word;
        font: var(--font-display);
        font-size: 1.08rem;
        line-height: 1.4;
    }

    .set-meta {
        grid-area: meta;
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;

        & :global(.lang-icon) {
            width: 1.15rem;
            height: 1.15rem;
        }
    }

    .set-count {
        grid-area: count;
        align-self: end;

        color: var(--text);
        font-size: var(--fs-3);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .set-cards {
        grid-area: cards;
        align-self: end;
        justify-self: end;

        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    /* An empty set is still a valid set — its card count reads as a
       spelling-error hint, like a deck without cards. */
    .set-cards.empty {
        color: var(--danger);
        text-decoration: underline wavy;
        text-decoration-color: var(--danger);
        text-decoration-thickness: 1px;
        text-underline-offset: 3px;
    }

    .set-progress {
        grid-area: progress;
        display: block;
    }
</style>
