<script lang="ts">
    import { onMount } from "svelte";
    import SectionLabel from "#components/shared/ui/SectionLabel.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import PlusIcon from "#components/icons/PlusIcon.svelte";
    import SetCard from "#components/home/SetCard.svelte";
    import { decks } from "#components/model/decks.svelte";
    import { sets } from "#components/model/sets.svelte";
    import { UI } from "#messages/locale.svelte";

    // The section still reads the facade (init is idempotent); set
    // creation lives in the CreateSetDialog — the button only opens
    // it (the page wires the handler, #63's D5).
    onMount(() => {
        void sets.init();
    });

    let { onCreateSet }: { onCreateSet: () => void } = $props();

    const hasDecks = $derived(Object.keys(decks.decks).length > 0);
    const setItems = $derived(Object.values(sets.sets));
</script>

{#if hasDecks}
    <section class="sets" aria-label={UI.setsHeading}>
        <SectionLabel>
            <span class="sets-label">
                <span class="sets-title">{UI.setsHeading}</span>
                <Button variant="secondary" onclick={onCreateSet}>
                    {#snippet leading()}<PlusIcon size={15} />{/snippet}
                    {UI.newSet}
                </Button>
            </span>
        </SectionLabel>
        <p class="sets-subtitle">{UI.setsSubtitle}</p>

        {#if setItems.length > 0}
            <div class="set-grid">
                {#each setItems as item (item.slug)}
                    <SetCard {item} />
                {/each}
            </div>
        {/if}
    </section>
{/if}

<style lang="postcss">
    .sets {
        margin-top: 1.75rem;
    }

    .sets-label {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;

        width: 100%;
    }

    .sets-title {
        min-width: 0;
        hyphens: auto;
        overflow-wrap: break-word;
    }

    .sets-subtitle {
        margin: -0.4rem 0 0.8rem;

        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 500;
    }

    /* Masonry columns like the folder sections — the SetCard roots are
       child components, hence the anchored :global. */
    .set-grid {
        columns: 3;
        column-gap: 0.8rem;

        & :global(.set-card) {
            break-inside: avoid;
            margin-bottom: 0.8rem;
        }
    }

    @media (max-width: 900px) {
        .set-grid {
            columns: 2;
        }
    }

    @media (max-width: 540px) {
        .set-grid {
            columns: 1;
        }
    }
</style>
