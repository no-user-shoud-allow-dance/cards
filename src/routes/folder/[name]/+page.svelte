<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { fly } from "svelte/transition";
    import {
        Button,
        DeckGrid,
        EmptyState,
        FolderIcon,
        Page,
        PageHeader,
        PencilIcon,
        ReadyGate,
        TrashIcon,
        decks,
        folderMembers,
    } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";
    import { core, dialogStore, foldersStore, toastStore } from "#lib";

    let { data } = $props();

    // Decks live only in this browser (IndexedDB); wait for them before
    // rendering so the first client render shows real content — the
    // home page's init pattern.
    let ready = $state(false);

    onMount(() => {
        void foldersStore.init();
        decks.init().then(() => {
            ready = true;
        });
    });

    // The folder's members, derived from the reactive store — a deck
    // moved elsewhere disappears live; the last one leaves the empty
    // state. Unknown folder names are simply empty folders.
    const members = $derived(folderMembers(Object.values(decks.decks), data.folder));

    // Rename form (the SetManager inline-form pattern): the folder name
    // rides the URL, so the form state resets on every navigation.
    let editing = $state(false);
    let renameValue = $state("");
    let renameInput = $state<HTMLInputElement | null>(null);

    $effect(() => {
        void data.folder;
        editing = false;
    });

    $effect(() => {
        if (editing) renameInput?.focus();
    });

    function startRename(): void {
        renameValue = data.folder;
        editing = true;
    }

    // On success the page becomes the new name's page — renameFolder
    // returns the parsed name (trim, »Eigene« fallback).
    async function submitRename(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        try {
            const next = await decks.renameFolder(data.folder, renameValue);
            editing = false;
            goto(resolve("/folder/[name]", { name: encodeURIComponent(next) }));
        } catch (error) {
            if (core.isNscError(error)) toastStore.errorCode(error.code);
        }
    }

    // The confirm shows the member count first; confirmed, the members
    // fall back to »Eigene« and the page never renders its own
    // emptiness — it goes home.
    async function deleteFolder(): Promise<void> {
        const ok = await dialogStore.open({
            title: UI.deleteFolderTitle(data.folder),
            message: UI.deleteFolderBody(members.length),
            confirmLabel: UI.delete,
            cancelLabel: UI.cancel,
            bg: "danger",
        });
        if (!ok) return;
        await decks.deleteFolder(data.folder);
        goto(resolve("/"));
    }

    function togglePin(slug: string): void {
        void decks.togglePinned(slug);
    }
</script>

<svelte:head>
    <title>{data.folder} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/folder/${encodeURIComponent(data.folder)}`)} />
    <meta property="og:url" content={canonicalUrl(`/folder/${encodeURIComponent(data.folder)}`)} />
</svelte:head>

<ReadyGate bind:ready>
    <Page>
        <PageHeader title={data.folder} subtitle={UI.deckCountLabel(members.length)} />

        {#if members.length === 0}
            <EmptyState
                message={UI.emptyFolderPage}
                action={{ href: resolve("/"), label: UI.toHomeAria }}
            >
                {#snippet icon()}
                    <FolderIcon size={40} />
                {/snippet}
            </EmptyState>
        {:else}
            <!-- The action views (rename form, button row) swap in one
                 grid cell, like the DeckManager/SetManager pattern. -->
            <div class="folder-actions">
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
                            aria-label={UI.renameFolderName}
                        />
                        <Button variant="primary" type="submit">{UI.rename}</Button>
                        <Button onclick={() => (editing = false)}>{UI.cancel}</Button>
                    </form>
                {:else}
                    <div class="folder-actions-row" transition:fly={{ y: -6, duration: 160 }}>
                        <Button onclick={startRename}>
                            {#snippet leading()}<PencilIcon size={15} />{/snippet}
                            {UI.renameFolder}
                        </Button>
                        {#if data.folder !== core.FOLDER_DEFAULT}
                            <Button variant="danger" onclick={deleteFolder}>
                                {#snippet leading()}<TrashIcon size={15} />{/snippet}
                                {UI.deleteFolder}
                            </Button>
                        {/if}
                    </div>
                {/if}
            </div>

            <DeckGrid decks={members} onTogglePin={togglePin} />
        {/if}
    </Page>
</ReadyGate>

<style lang="postcss">
    /* The swap container: both action views stack in one grid cell. */
    .folder-actions {
        display: grid;
        align-items: center;

        margin: 1.5rem 0;

        & > * {
            grid-area: 1 / 1;
            justify-self: start;
        }
    }

    .folder-actions-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
    }

    /* The SetManager inline-form pattern: the input takes the title's
       measure, submit + cancel ride along. */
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
