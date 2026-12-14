<script lang="ts">
    import { onMount } from "svelte";
    import { resolve } from "$app/paths";
    import {
        DeckGrid,
        EmptyState,
        FolderIcon,
        Page,
        PageHeader,
        ReadyGate,
        decks,
        specialFolderKeyOf,
        specialFolderMembers,
    } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    let { data } = $props();

    // Decks live only in this browser (IndexedDB); wait for them before
    // rendering so the first client render shows real content — the
    // home page's init pattern.
    let ready = $state(false);

    onMount(() => {
        decks.init().then(() => {
            ready = true;
        });
    });

    // The whitelist is the page's identity: the two special sections
    // exist, any other key renders the empty state (#47's D7 parity —
    // no 404).
    const key = $derived(specialFolderKeyOf(data.key));

    // The section's members, derived from the reactive store — a deck
    // saved out of the drafts (or fetched back from the archive)
    // disappears live; the last one leaves the empty state.
    const members = $derived(
        key === null ? [] : specialFolderMembers(Object.values(decks.decks), key)
    );

    // The section's localized heading — the home section's label.
    // Unknown keys have no honest heading: they render no header.
    const heading = $derived.by(() => {
        if (key === "drafts") return UI.draftsHeading;
        if (key === "archive") return UI.archiveHeading;
        return null;
    });

    // The document title: the section heading, or the bare app name
    // for unknown keys (they render no header).
    const title = $derived(heading === null ? "NSC" : `${heading} – NSC`);
</script>

<svelte:head>
    <title>{title}</title>
    <link rel="canonical" href={canonicalUrl(`/sfolder/${encodeURIComponent(data.key)}`)} />
    <meta property="og:url" content={canonicalUrl(`/sfolder/${encodeURIComponent(data.key)}`)} />
</svelte:head>

<ReadyGate bind:ready>
    <Page>
        {#if heading !== null}
            <PageHeader title={heading} subtitle={UI.deckCountLabel(members.length)} />
        {/if}

        {#if heading !== null}
            <PageHeader title={heading} subtitle={UI.deckCountLabel(members.length)} />
        {/if}

        {#if members.length > 0}
            <!-- No pin rows here: every row is a draft or an archived
                 deck, so DeckCard hides the pin (the existing
                 draft/archived flags) and the grid gets no handler. -->
            <DeckGrid decks={members} />
        {:else}
            <EmptyState
                message={UI.emptyFolderPage}
                action={{ href: resolve("/"), label: UI.toHomeAria }}
            >
                {#snippet icon()}
                    <FolderIcon size={40} />
                {/snippet}
            </EmptyState>
        {/if}
    </Page>
</ReadyGate>
