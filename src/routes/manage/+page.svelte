<script lang="ts">
    import { onMount } from "svelte";
    import { SvelteSet } from "svelte/reactivity";
    import { resolve } from "$app/paths";
    import { fly } from "svelte/transition";
    import {
        BoxIcon,
        Button,
        CheckBox,
        Chip,
        EmptyState,
        FolderPickerDialog,
        Page,
        PageHeader,
        PinIcon,
        ReadyGate,
        SectionLabel,
        decks,
        groupDecksByFolder,
        type DeckInfo,
    } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";
    import { core, dialogStore, toastStore } from "#lib";
    import RenamePatternDialog from "./RenamePatternDialog.svelte";

    // The bulk management page (#61): every deck of this browser in its
    // library group — choose decks, then act on them together. Decks
    // live only in this browser (IndexedDB); the home page's init
    // pattern waits for them before rendering.
    let ready = $state(false);

    onMount(() => {
        decks.init().then(() => {
            ready = true;
        });
    });

    // The shared grouping (home, /rename) with the archive group: this
    // page manages every deck, retired ones included.
    const groups = $derived(groupDecksByFolder(Object.values(decks.decks)));

    // The flat rows of all groups, keyed by slug.
    const rows = $derived([
        ...groups.folders.flatMap((group) => group.decks),
        ...groups.drafts,
        ...groups.archived,
    ]);

    // Transient selection (#61 D2) — nothing persists. A slug deleted
    // in another tab keeps sitting in the set but drops out of every
    // count and action through `selectedRows`. (SvelteSet is reactive
    // on its own — no $state wrap.)
    let selected = new SvelteSet<string>();

    const selectedRows = $derived(rows.filter((row) => selected.has(row.slug)));
    const selectedCount = $derived(selectedRows.length);

    // The eligible subsets (#61 D3): move and archive act only on
    // saved, non-archived decks; unarchive only on archived ones.
    // Rename and delete act on the whole selection.
    const moveArchiveRows = $derived(selectedRows.filter((row) => !row.draft && !row.archived));
    const unarchiveRows = $derived(selectedRows.filter((row) => row.archived === true));
    const draftsSelected = $derived(selectedRows.some((row) => row.draft));
    const archivedSelected = $derived(selectedRows.some((row) => row.archived === true));

    function toggleRow(slug: string, checked: boolean): void {
        if (checked) selected.add(slug);
        else selected.delete(slug);
    }

    function selectGroup(groupRows: readonly DeckInfo[]): void {
        for (const row of groupRows) selected.add(row.slug);
    }

    function clearSelection(): void {
        selected.clear();
    }

    // One shared write path for the bar's actions (#61 D7): the bulk
    // helper's first NscError surfaces once; the reactive groups show
    // what was applied.
    let busy = $state(false);

    async function runBulk(action: () => Promise<unknown>): Promise<void> {
        busy = true;
        try {
            await action();
        } catch (error) {
            if (core.isNscError(error)) toastStore.errorCode(error.code);
        } finally {
            busy = false;
        }
    }

    // The pattern dialog's apply: the names arrive validated and only
    // for decks the pattern affects; update keeps slugs, so progress,
    // folders and set memberships stay put (#61 D4).
    let patternOpen = $state(false);

    async function applyPattern(names: Record<string, string>): Promise<void> {
        await runBulk(async () => {
            for (const [slug, name] of Object.entries(names)) {
                await decks.update(slug, { name });
            }
            patternOpen = false;
            toastStore.success(UI.renameSaved);
        });
    }

    // Move via the shared folder dialog (#61 D5): the facade drops the
    // ineligible members itself; a failed move toasts and leaves the
    // dialog open (the deck page's pattern).
    let moveOpen = $state(false);

    async function moveSelected(folder: string): Promise<void> {
        const slugs = moveArchiveRows.map((row) => row.slug);
        await runBulk(async () => {
            await decks.moveAll(slugs, folder);
            moveOpen = false;
        });
    }

    async function archiveSelected(): Promise<void> {
        const slugs = moveArchiveRows.map((row) => row.slug);
        await runBulk(() => decks.archiveAll(slugs));
    }

    async function unarchiveSelected(): Promise<void> {
        const slugs = unarchiveRows.map((row) => row.slug);
        await runBulk(() => decks.unarchiveAll(slugs));
    }

    // One confirm for the destructive bulk (#61 D6): the count and the
    // set consequence, then one remove loop.
    async function deleteSelected(): Promise<void> {
        const slugs = selectedRows.map((row) => row.slug);
        const ok = await dialogStore.open({
            title: UI.manageDeleteTitle(slugs.length),
            message: UI.manageDeleteBody,
            confirmLabel: UI.delete,
            cancelLabel: UI.cancel,
            bg: "danger",
        });
        if (!ok) return;
        await runBulk(() => decks.removeAll(slugs));
        clearSelection();
    }

    // Escape clears the selection (#61 D8) — never while a dialog is
    // open (the dialogs close themselves on Escape).
    function handleKeydown(event: KeyboardEvent): void {
        if (event.key !== "Escape") return;
        if (patternOpen || moveOpen || dialogStore.dialog !== null) return;
        clearSelection();
    }
</script>

<svelte:head>
    <title>{UI.manageTitle} – NSC</title>
    <meta name="description" content={UI.manageSubtitle} />
    <link rel="canonical" href={canonicalUrl("/manage")} />
    <meta property="og:url" content={canonicalUrl("/manage")} />
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

{#snippet deckGroup(label: string, groupRows: DeckInfo[])}
    <section class="manage-group" aria-label={label}>
        <div class="group-head">
            <SectionLabel>
                {label}
                <span class="group-count">· {UI.deckCountLabel(groupRows.length)}</span>
            </SectionLabel>
            <button type="button" class="select-all" onclick={() => selectGroup(groupRows)}>
                {UI.manageSelectAll}
            </button>
        </div>
        <ul class="group-list" role="list">
            {#each groupRows as row (row.slug)}
                <li class="manage-row" class:selected={selected.has(row.slug)}>
                    <CheckBox
                        label={row.name}
                        checked={selected.has(row.slug)}
                        onchange={(checked) => toggleRow(row.slug, checked)}
                    />
                    <span class="row-meta">
                        {UI.countCards(row.count)}
                        {#if row.pinned}
                            <Chip tone="primary" size="sm" title={UI.pin}>
                                <PinIcon filled={row.pinned} size={13} />
                            </Chip>
                        {/if}
                        {#if row.draft}
                            <Chip tone="info" size="sm">{UI.draftBadge}</Chip>
                        {/if}
                        {#if row.archived}
                            <Chip tone="moon" size="sm">{UI.archiveHeading}</Chip>
                        {/if}
                    </span>
                </li>
            {/each}
        </ul>
    </section>
{/snippet}

<ReadyGate bind:ready>
    <Page>
        <PageHeader title={UI.manageTitle} subtitle={UI.manageSubtitle} compact />

        {#if rows.length === 0}
            <EmptyState
                message={UI.emptyHome}
                action={{ href: resolve("/"), label: UI.toHomeAria }}
            >
                {#snippet icon()}
                    <BoxIcon size={40} />
                {/snippet}
            </EmptyState>
        {:else}
            {#each groups.folders as group (group.folder)}
                {@render deckGroup(group.folder, group.decks)}
            {/each}
            {#if groups.drafts.length > 0}
                {@render deckGroup(UI.draftsHeading, groups.drafts)}
            {/if}
            {#if groups.archived.length > 0}
                {@render deckGroup(UI.archiveHeading, groups.archived)}
            {/if}

            {#if selectedCount > 0}
                <aside class="action-bar" transition:fly={{ y: 12, duration: 160 }}>
                    <div class="bar-head">
                        <span class="selection-count">
                            {UI.manageSelectedCount(selectedCount)}
                        </span>
                        {#if draftsSelected}
                            <span class="bar-hint">{UI.manageDraftHint}</span>
                        {/if}
                        {#if archivedSelected}
                            <span class="bar-hint">{UI.manageArchivedHint}</span>
                        {/if}
                    </div>
                    <div class="bar-actions">
                        <Button
                            variant="primary"
                            onclick={() => (patternOpen = true)}
                            disabled={busy}
                        >
                            {UI.manageRenamePattern}
                        </Button>
                        <Button
                            onclick={() => (moveOpen = true)}
                            disabled={busy || moveArchiveRows.length === 0}
                        >
                            {UI.changeFolder} ({moveArchiveRows.length})
                        </Button>
                        <Button
                            onclick={archiveSelected}
                            disabled={busy || moveArchiveRows.length === 0}
                        >
                            {UI.archive} ({moveArchiveRows.length})
                        </Button>
                        <Button
                            onclick={unarchiveSelected}
                            disabled={busy || unarchiveRows.length === 0}
                        >
                            {UI.unarchive} ({unarchiveRows.length})
                        </Button>
                        <Button variant="danger" onclick={deleteSelected} disabled={busy}>
                            {UI.delete}
                        </Button>
                        <Button onclick={clearSelection} disabled={busy}>
                            {UI.manageClearSelection}
                        </Button>
                    </div>
                </aside>
            {/if}
        {/if}
    </Page>
</ReadyGate>

<RenamePatternDialog bind:open={patternOpen} rows={selectedRows} onapply={applyPattern} {busy} />

<FolderPickerDialog
    bind:open={moveOpen}
    title={UI.changeFolder}
    hint={UI.manageMoveHint(moveArchiveRows.length)}
    folders={decks.simpleFolders}
    {busy}
    onselect={moveSelected}
/>

<style lang="postcss">
    .manage-group {
        margin-top: 1.5rem;
    }

    /* The group heading line: the section label left, the per-group
       select-all right (quiet, the inline-form family). */
    .group-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.8rem;
    }

    .group-count {
        font-weight: 400;
    }

    .select-all {
        padding: 0.3rem 0.7rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text-muted);

        font: inherit;
        font-size: var(--fs-3);
        font-weight: 600;

        cursor: pointer;

        transition:
            border-color var(--transition-fast),
            color var(--transition-fast);

        &:hover {
            border-color: var(--primary);
            color: var(--primary);
        }

        &:focus-visible {
            outline: 3px solid var(--focus-ring);
            outline-offset: 2px;
        }
    }

    .group-list {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;

        margin: 0;
        padding: 0;
        list-style: none;
    }

    /* One row (the /rename row pattern): the labelled checkbox with
       the deck name, its muted context (card count, badges) to the
       right. The selected border marks checked rows. */
    .manage-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 0.3rem 0.8rem;

        padding: 0.5rem 0.7rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);

        &.selected {
            border-color: var(--primary);
            background: var(--primary-soft);
        }
    }

    /* The checkbox's label text is the deck name (H7: deck names take
       the serif in the deck library's rows). */
    .manage-row :global(.checkbox .label) {
        font: var(--font-display);
        font-size: 1.02rem;
        overflow-wrap: anywhere;
    }

    .row-meta {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;

        color: var(--text-muted);
        font-size: var(--fs-3);
        white-space: nowrap;
    }

    /* The sticky action bar (#61 D2): appears with the first
       selection, stays above the rows while they scroll. */
    .action-bar {
        position: sticky;
        bottom: 1rem;
        z-index: 5;

        display: flex;
        flex-direction: column;
        gap: 0.45rem;

        margin-top: 1.5rem;
        padding: 0.8rem 0.9rem;

        border: 1px solid var(--border-strong);
        border-radius: var(--radius-lg);

        background: var(--surface);
        box-shadow: var(--shadow-card);
    }

    .bar-head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.35rem 1.1rem;
    }

    .selection-count {
        color: var(--text);
        font-size: var(--fs-4);
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }

    /* The ineligibility hints (#61 D3): they name the decks the
       eligible-count buttons skip. */
    .bar-hint {
        color: var(--text-muted);
        font-size: var(--fs-3);
    }

    .bar-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
    }

    @media (max-width: 540px) {
        .action-bar {
            bottom: 0.5rem;
        }

        .bar-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
        }

        .row-meta {
            flex-basis: 100%;
            justify-content: flex-start;
        }
    }
</style>
