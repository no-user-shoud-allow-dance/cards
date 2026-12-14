<script lang="ts">
    import { onMount } from "svelte";
    import { resolve } from "$app/paths";
    import {
        BoxIcon,
        Button,
        Chip,
        EmptyState,
        Page,
        PageHeader,
        ReadyGate,
        SectionLabel,
        decks,
        groupDecksByFolder,
        type DeckInfo,
    } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";
    import { core, messages, toastStore } from "#lib";

    // Decks live only in this browser (IndexedDB); wait for them before
    // rendering so the first client render shows real content — the
    // home page's init pattern.
    let ready = $state(false);

    onMount(() => {
        decks.init().then(() => {
            ready = true;
        });
    });

    // The same grouping the home page renders: folder groups plus the
    // fixed drafts group. Archived decks are retired from the learning
    // surfaces and stay off this page (the deck page unarchives).
    const groups = $derived(groupDecksByFolder(Object.values(decks.decks)));

    // Edited names by slug — absent means unchanged.
    let edits = $state<Record<string, string>>({});

    /** One row's edit state: the input value, its dirty flag and its mapped error. */
    interface RowState {
        value: string;
        dirty: boolean;
        /** Mapped title error sentence; null while the name is valid. */
        error: string | null;
    }

    // Live per-row validation (the updateRaw pattern): parseDeckTitle
    // semantics decide dirty — a value that trims to the unchanged name
    // is not dirty — and the error code maps to its sentence.
    function rowState(row: DeckInfo): RowState {
        const value = edits[row.slug] ?? row.name;
        try {
            const name = core.parseDeckTitle(value);
            return { value, dirty: name !== row.name, error: null };
        } catch (error) {
            if (!core.isNscError(error)) throw error;
            return {
                value,
                dirty: value.trim() !== row.name,
                error: messages.errorMessage(error.code),
            };
        }
    }

    // The grid's flat rows (folder groups first, drafts below) and their
    // edit states, keyed by slug.
    const rows = $derived([...groups.folders.flatMap((group) => group.decks), ...groups.drafts]);

    const states = $derived.by(() => {
        const map: Record<string, RowState> = {};
        for (const row of rows) map[row.slug] = rowState(row);
        return map;
    });

    const dirtyRows = $derived(rows.filter((row) => states[row.slug]!.dirty));

    // The changed rows split by validity: an invalid dirty row blocks
    // the whole save — never a silent partial application (plan D5).
    const validChanges = $derived(dirtyRows.filter((row) => states[row.slug]!.error === null));
    const saveBlocked = $derived(validChanges.length !== dirtyRows.length);

    let saving = $state(false);

    // One decks.update per changed row — the facade's rename primitive
    // keeps the slug, so progress, folders and set memberships stay
    // put. A deck deleted in another tab mid-editing no-ops inside
    // update; its row vanishes from the reactive grid.
    async function saveAll(): Promise<void> {
        // Snapshot before the writes: every update flips its row's dirty
        // flag, so the loop must not re-read the derived mid-flight.
        const changes = [...validChanges];
        if (changes.length === 0) return;
        saving = true;
        try {
            for (const row of changes) {
                await decks.update(row.slug, { name: states[row.slug]!.value });
            }
            edits = {};
            toastStore.success(UI.renameSaved);
        } catch (error) {
            if (core.isNscError(error)) toastStore.errorCode(error.code);
        } finally {
            saving = false;
        }
    }

    function edit(slug: string, value: string): void {
        edits[slug] = value;
    }
</script>

<svelte:head>
    <title>{UI.renameTitle} – NSC</title>
    <meta name="description" content={UI.renameSubtitle} />
    <link rel="canonical" href={canonicalUrl("/rename")} />
    <meta property="og:url" content={canonicalUrl("/rename")} />
</svelte:head>

{#snippet deckGroup(folder: string, groupDecks: DeckInfo[])}
    <section class="rename-group" aria-label={folder}>
        <SectionLabel>
            {folder}
            <span class="group-count">· {UI.deckCountLabel(groupDecks.length)}</span>
        </SectionLabel>
        <ul class="group-list">
            {#each groupDecks as row (row.slug)}
                {@const state = states[row.slug]!}
                <li class="rename-row" class:dirty={state.dirty}>
                    <input
                        class="rename-input"
                        class:invalid={state.error !== null}
                        type="text"
                        value={state.value}
                        aria-label={UI.renameDeckAria(row.name)}
                        oninput={(event) => edit(row.slug, event.currentTarget.value)}
                    />
                    <span class="row-meta">
                        {UI.countCards(row.count)}
                        {#if row.draft}
                            <Chip tone="info" size="sm">{UI.draftBadge}</Chip>
                        {/if}
                    </span>
                    {#if state.dirty && state.error}
                        <span class="row-error" role="alert">{state.error}</span>
                    {/if}
                </li>
            {/each}
        </ul>
    </section>
{/snippet}

<ReadyGate bind:ready>
    <Page>
        <PageHeader title={UI.renameTitle} subtitle={UI.renameSubtitle} compact />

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
            <div class="rename-actions">
                <Button
                    variant="primary"
                    onclick={saveAll}
                    disabled={dirtyRows.length === 0 || saveBlocked}
                    busy={saving}
                >
                    {UI.renameSaveAll}
                </Button>
            </div>

            {#each groups.folders as group (group.folder)}
                {@render deckGroup(group.folder, group.decks)}
            {/each}
            {#if groups.drafts.length > 0}
                {@render deckGroup(UI.draftsHeading, groups.drafts)}
            {/if}
        {/if}
    </Page>
</ReadyGate>

<style lang="postcss">
    .rename-actions {
        display: flex;

        margin: 1.25rem 0 0.5rem;
    }

    .rename-group {
        margin-top: 1.5rem;
    }

    .group-list {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;

        margin: 0;
        padding: 0;
        list-style: none;
    }

    /* One row: the name input with its muted context (card count, draft
       badge) to the right; a validation error spans below. The dirty
       border marks rows with unsaved changes. */
    .rename-row {
        display: grid;
        grid-template-columns: 1fr auto;
        align-items: center;

        column-gap: 0.8rem;
        row-gap: 0.15rem;

        padding: 0.5rem 0.7rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);

        &.dirty {
            border-color: var(--primary);
        }
    }

    .rename-input {
        min-width: 0;

        padding: 0.45rem 0.6rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text);

        font: inherit;
        font-size: var(--fs-4);

        transition: border-color var(--transition-fast);

        &:hover {
            border-color: var(--border-strong);
        }

        &:focus {
            border-color: var(--primary);
            outline: none;
            box-shadow: 0 0 0 3px var(--focus-ring);
        }

        &.invalid {
            border-color: var(--danger-border);
        }
    }

    .row-meta {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;

        color: var(--text-muted);
        font-size: var(--fs-3);
        white-space: nowrap;
    }

    .row-error {
        grid-column: 1 / -1;

        color: var(--danger-text);
        font-size: var(--fs-3);
    }

    @media (max-width: 540px) {
        .rename-row {
            grid-template-columns: 1fr;
        }

        .row-meta {
            justify-content: flex-start;
        }
    }
</style>
