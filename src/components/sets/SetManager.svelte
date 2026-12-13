<script lang="ts">
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { fade, fly } from "svelte/transition";
    import { sets } from "#components/model/sets.svelte";
    import type { LoadedSet } from "#components/model/setView";
    import PageHeader from "#components/shared/ui/PageHeader.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import PencilIcon from "#components/icons/PencilIcon.svelte";
    import TrashIcon from "#components/icons/TrashIcon.svelte";
    import { toastStore } from "#lib/state/toasts.svelte";
    import { isNscError } from "#lib/core/errors";
    import { UI } from "#messages/locale.svelte";

    let { set }: { set: LoadedSet } = $props();

    // CTA logic mirrors the deck page: a fresh set starts with the
    // overview ("Karten ansehen" + "Lernmodus starten"), a set with any
    // progress continues in the cram session.
    const isOverviewCta = $derived(!set.hasProgress && !set.overviewComplete);

    let editing = $state(false);
    let renameValue = $state("");
    let renameInput = $state<HTMLInputElement | null>(null);
    let confirmDelete = $state(false);

    // Reset per-set action state when navigating to another set.
    $effect(() => {
        void set.slug;
        editing = false;
        confirmDelete = false;
    });

    $effect(() => {
        if (editing) renameInput?.focus();
    });

    function startRename(): void {
        renameValue = set.name;
        confirmDelete = false;
        editing = true;
    }

    async function submitRename(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        try {
            await sets.rename(set.slug, renameValue);
        } catch (error) {
            if (isNscError(error)) toastStore.errorCode(error.code);
            return;
        }
        editing = false;
    }

    // Deletes the set record only — member decks and their progress stay.
    async function deleteSet(): Promise<void> {
        await sets.remove(set.slug);
        goto(resolve("/"));
    }
</script>

<PageHeader>
    {#snippet title()}
        {#if editing}
            <form
                class="inline-form"
                onsubmit={submitRename}
                transition:fly={{ y: -6, duration: 160 }}
            >
                <input
                    class="inline-input"
                    type="text"
                    bind:this={renameInput}
                    bind:value={renameValue}
                    aria-label={UI.setNameLabel}
                />
                <Button variant="primary" type="submit">{UI.rename}</Button>
                <Button onclick={() => (editing = false)}>{UI.cancel}</Button>
            </form>
        {:else}
            <button
                type="button"
                class="title-part"
                class:editing
                title={UI.rename}
                aria-label={UI.setRenameAria(set.name)}
                onclick={startRename}
            >
                {set.name}
            </button>
        {/if}
    {/snippet}
</PageHeader>

<!-- The rename form takes over the title; the action row waits it
     out (the DeckManager swap pattern). -->
{#if !editing}
    <div class="set-actions" transition:fly={{ y: -6, duration: 160 }}>
        <div class="set-actions-row">
            {#if set.cards.length > 0}
                {#if isOverviewCta}
                    <Button
                        variant="overview"
                        href={resolve("/sets/[slug]/overview", { slug: set.slug })}
                    >
                        {UI.ctaViewCards}
                        <span aria-hidden="true">→</span>
                    </Button>
                    <Button
                        variant="secondary"
                        href={resolve("/sets/[slug]/cram", { slug: set.slug })}
                    >
                        {UI.startStudy}
                    </Button>
                {:else}
                    <Button
                        variant="primary"
                        href={resolve("/sets/[slug]/cram", { slug: set.slug })}
                    >
                        {UI.ctaContinue}
                        <span aria-hidden="true">→</span>
                    </Button>
                {/if}
            {/if}
            <Button onclick={startRename}>
                {#snippet leading()}<PencilIcon size={15} />{/snippet}
                {UI.rename}
            </Button>
            {#key confirmDelete}
                <div class="delete-action" in:fade={{ duration: 120 }}>
                    <Button
                        variant="danger"
                        onclick={confirmDelete ? deleteSet : () => (confirmDelete = true)}
                    >
                        {#snippet leading()}<TrashIcon size={15} />{/snippet}
                        {confirmDelete ? UI.setDeleteConfirm : UI.delete}
                    </Button>
                </div>
            {/key}
        </div>
    </div>
{/if}

<style lang="postcss">
    /* Wraps the title snippet inside PageHeader's h1; snippet content is
       scoped here, so no :global is needed. */
    .title-part {
        font: inherit;
        color: inherit;

        margin: 0;
        padding: 0;

        border: 0;
        background: none;

        overflow-wrap: anywhere;

        cursor: pointer;
        text-decoration: underline dotted;
        text-underline-offset: 0.18em;
        text-decoration-color: transparent;
        transition:
            0.3s text-decoration-color ease,
            0.3s text-decoration ease;

        &:hover {
            color: var(--primary);
            text-decoration: underline dotted;
            text-decoration-color: var(--primary);
        }

        &.editing {
            color: var(--primary);
            text-decoration: underline;
            text-decoration-color: var(--primary);
        }
    }

    .set-actions {
        display: grid;
        align-items: center;

        margin: 1.5rem 0;
    }

    /* The action views (default row, rename form) swap with fly
       transitions; stacking them in one grid cell keeps the swap in
       place (the DeckManager pattern). */
    .set-actions > * {
        grid-area: 1 / 1;
        justify-self: start;
    }

    .set-actions-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
    }

    .delete-action {
        display: flex;
    }

    .inline-form {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        width: 100%;
    }

    .inline-input {
        font: inherit;
        font-size: var(--fs-5);

        flex: 1 0 0;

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
</style>
