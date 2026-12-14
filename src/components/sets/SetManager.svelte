<script lang="ts">
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { fade, fly } from "svelte/transition";
    import { sets } from "#components/model/sets.svelte";
    import { DECK_TYPES } from "#components/model/deckTypes";
    import type { LoadedSet } from "#components/model/setView";
    import PageHeader from "#components/shared/ui/PageHeader.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import Toggle from "#components/shared/ui/Toggle.svelte";
    import PencilIcon from "#components/icons/PencilIcon.svelte";
    import TrashIcon from "#components/icons/TrashIcon.svelte";
    import { toastStore } from "#lib/state/toasts.svelte";
    import { isNscError } from "#lib/core/errors";
    import { UI } from "#messages/locale.svelte";

    let { set }: { set: LoadedSet } = $props();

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

    // The set's pure-mode switch (#44): the aggregate over the members'
    // EFFECTIVE modes — all on, all off, or in-between when mixed. It
    // views effective state and writes per-deck overrides; no set-level
    // record exists (a member added later keeps its own mode, so the
    // switch may go in-between again). Capability gate in DeckManager
    // parity: empty sets and english-typed sets show no switch.
    const showsPureSwitch = $derived(
        set.deckType !== undefined && DECK_TYPES[set.deckType].pureMode && set.decks.length > 0
    );
    const pureAllOn = $derived(set.decks.every((deck) => deck.pureModeEnabled));
    const pureMixed = $derived(!pureAllOn && set.decks.some((deck) => deck.pureModeEnabled));
    // The hint id travels with the slug (the component survives set
    // navigation) and only renders while mixed.
    const pureHintId = $derived(`set-pure-mode-hint-${set.slug}`);

    // The bulk write: one per-deck override per existing member, ghosts
    // dropped inside the facade. Errors surface once, here.
    async function writePureMode(value: boolean): Promise<void> {
        try {
            await sets.setPureMode(set.slug, value);
        } catch (error) {
            if (isNscError(error)) toastStore.errorCode(error.code);
        }
    }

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
     out (the DeckManager swap pattern). The study CTAs live in the
     page's hero (StudyHero), not here. -->
{#if !editing}
    <div class="set-actions" transition:fly={{ y: -6, duration: 160 }}>
        <div class="set-actions-row">
            <Button onclick={startRename}>
                {#snippet leading()}<PencilIcon size={15} />{/snippet}
                {UI.rename}
            </Button>
            {#if showsPureSwitch}
                <div class="pure-switch">
                    <Toggle
                        label={UI.pureMode}
                        checked={pureAllOn}
                        indeterminate={pureMixed}
                        aria-describedby={pureMixed ? pureHintId : undefined}
                        onchange={(value) => void writePureMode(value)}
                    />
                    {#if pureMixed}
                        <span class="pure-hint" id={pureHintId}>{UI.pureModeMixedHint}</span>
                    {/if}
                </div>
            {/if}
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

    /* Switch + hint wrap as one row item; the hint rides along. */
    .pure-switch {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    .pure-hint {
        color: var(--text-muted);
        font-size: var(--fs-3);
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
