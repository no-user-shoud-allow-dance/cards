<script lang="ts">
    import { onMount } from "svelte";
    import { fly } from "svelte/transition";
    import SectionLabel from "#components/shared/ui/SectionLabel.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import PlusIcon from "#components/icons/PlusIcon.svelte";
    import SetCard from "#components/home/SetCard.svelte";
    import SetDeckPicker from "#components/sets/SetDeckPicker.svelte";
    import { decks } from "#components/model/decks.svelte";
    import { sets } from "#components/model/sets.svelte";
    import type { DeckType } from "#lib/core/deck/document";
    import { toastStore } from "#lib/state/toasts.svelte";
    import { isNscError } from "#lib/core/errors";
    import { UI } from "#messages/locale.svelte";

    // The section needs both facades: the list reads the compiled sets,
    // the create form writes a new record. init() is idempotent.
    onMount(() => {
        void sets.init();
    });

    const hasDecks = $derived(Object.keys(decks.decks).length > 0);
    const setItems = $derived(Object.values(sets.sets));

    // The inline create form (the deck-actions inline-form pattern, not
    // a dialog — dialogStore is text-only).
    let open = $state(false);
    let name = $state("");
    let selected = $state<string[]>([]);

    // The type lock engages on the first pick: the picker then disables
    // every deck of another type.
    const lockedType = $derived.by((): DeckType | null => {
        if (selected.length === 0) return null;
        return sets.pickerRows.find((row) => row.slug === selected[0])?.deckType ?? null;
    });

    function toggleDeck(slug: string): void {
        selected = selected.includes(slug)
            ? selected.filter((s) => s !== slug)
            : [...selected, slug];
    }

    function resetForm(): void {
        name = "";
        selected = [];
        open = false;
    }

    async function submitCreate(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        try {
            const record = await sets.create(name, selected);
            // Unknown deck or a type mix — the picker prevents both, so
            // this is the defensive branch.
            if (!record) {
                toastStore.error(UI.setCreateTypeHint);
                return;
            }
        } catch (error) {
            // e.g. TITLE_EMPTY / TITLE_TOO_LONG from the name parse.
            if (isNscError(error)) toastStore.errorCode(error.code);
            return;
        }
        resetForm();
    }
</script>

{#if hasDecks}
    <section class="sets" aria-label={UI.setsHeading}>
        <SectionLabel>
            <span class="sets-label">
                <span class="sets-title">{UI.setsHeading}</span>
                <Button variant="secondary" onclick={() => (open = !open)}>
                    {#snippet leading()}<PlusIcon size={15} />{/snippet}
                    {UI.newSet}
                </Button>
            </span>
        </SectionLabel>
        <p class="sets-subtitle">{UI.setsSubtitle}</p>

        {#if open}
            <form
                class="create-form"
                onsubmit={submitCreate}
                transition:fly={{ y: -6, duration: 160 }}
            >
                <input
                    class="create-input"
                    type="text"
                    bind:value={name}
                    aria-label={UI.setNameLabel}
                    placeholder={UI.setNameLabel}
                />
                <div class="create-picker">
                    <SetDeckPicker
                        rows={sets.pickerRows}
                        checked={selected}
                        {lockedType}
                        onToggle={toggleDeck}
                    />
                </div>
                <div class="create-actions">
                    <Button
                        variant="primary"
                        type="submit"
                        disabled={!name.trim() || selected.length === 0}
                    >
                        {UI.setCreateAction}
                    </Button>
                    <Button onclick={resetForm}>{UI.cancel}</Button>
                </div>
            </form>
        {/if}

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

    .create-form {
        display: flex;
        flex-direction: column;
        gap: 0.8rem;

        margin-bottom: 1rem;
        padding: 1rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-lg);

        background: var(--surface-soft);
    }

    .create-input {
        font: inherit;
        font-size: var(--fs-5);

        padding: 0.6rem 0.65rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text);

        &:focus {
            border-color: var(--primary);
            outline: 2px solid var(--focus-ring);
        }
    }

    .create-picker {
        max-height: 18rem;
        overflow-y: auto;
    }

    .create-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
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
