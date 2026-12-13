<script lang="ts">
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { UI } from "#messages/locale.svelte";
    import SectionLabel from "#components/shared/ui/SectionLabel.svelte";
    import MoonIcon from "#components/icons/MoonIcon.svelte";
    import type { DeckTag } from "#components/model/deckView";

    /**
     * „Nach Tag lernen“: one chip per deck tag, each starting the deck's
     * cram session restricted to that tag's cards (`?tag=`). Chips of
     * tags without a single wakeable card render disabled with the moon
     * hint — the mooned state stays discoverable (plan #5, D4).
     */
    let { slug, tags }: { slug: string; tags: DeckTag[] } = $props();

    // Cards that can still enter a session: total minus the mooned ones.
    const wakeableOf = (stats: DeckTag["stats"]): number => stats.total - stats.hidden;

    function startTagSession(tag: string): void {
        // The route comes from resolve(); the tag rides as a query
        // parameter, which the rule's static analysis cannot see through.
        // eslint-disable-next-line svelte/no-navigation-without-resolve
        goto(`${resolve("/(deck)/cram/[slug]", { slug })}?tag=${encodeURIComponent(tag)}`);
    }
</script>

<section class="tag-section" aria-label={UI.studyByTag}>
    <SectionLabel>{UI.studyByTag}</SectionLabel>

    <div class="tag-chips">
        {#each tags as { tag, stats } (tag)}
            {@const asleep = stats.hidden > 0}
            {#snippet chipBody()}
                <span class="tag-name">#{tag}</span>
                <span class="tag-count">{UI.learnedOf(stats.learned, stats.total)}</span>
                {#if asleep}
                    <MoonIcon size={12} />
                {/if}
            {/snippet}
            {#if wakeableOf(stats) === 0}
                <button type="button" class="tag-chip" disabled title={UI.tagOnlyMooned}>
                    {@render chipBody()}
                    <span class="vh">{UI.tagOnlyMooned}</span>
                </button>
            {:else}
                <button type="button" class="tag-chip" onclick={() => startTagSession(tag)}>
                    {@render chipBody()}
                </button>
            {/if}
        {/each}
    </div>
</section>

<style lang="postcss">
    .tag-section {
        margin-bottom: 1rem;
    }

    .tag-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
    }

    /* The CardList tag chip look (Chip tone="folder" size="sm"), on a
       button: one tag vocabulary, now interactive. */
    .tag-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.3rem;

        padding: 0.15rem 0.55rem;

        border: 1px solid var(--chip-folder-border);
        border-radius: var(--radius-pill);

        background: var(--chip-folder-bg);
        color: var(--chip-folder-fg);

        font-size: var(--fs-2);
        font-weight: 500;
        line-height: 1.5;
        white-space: nowrap;

        cursor: pointer;

        transition:
            border-color var(--transition-fast),
            background var(--transition-fast),
            color var(--transition-fast);

        &:hover {
            border-color: var(--border-strong);
            background: var(--surface-hover);
            color: var(--text);
        }

        &:focus-visible {
            outline: 3px solid var(--focus-ring);
            outline-offset: 2px;
        }

        &:disabled {
            color: var(--chip-moon-fg);
            cursor: default;
        }
    }

    .tag-count {
        font-variant-numeric: tabular-nums;
    }

    /* Visually hidden text (the disabled chip's hint). */
    .vh {
        position: absolute;

        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;

        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;

        border: 0;
    }
</style>
