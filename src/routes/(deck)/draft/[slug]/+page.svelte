<script lang="ts">
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import {
        Button,
        Card,
        CardList,
        CheckIcon,
        DeckErrors,
        DeckManager,
        FolderPickerDialog,
        Page,
        SectionLabel,
        decks,
    } from "#components";
    import type { LoadedDeck } from "#components";
    import { core, toastStore } from "#lib";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    let { data } = $props();
    // The (deck) layout renders this page only when the deck exists and is
    // a draft (`#drafts`): saved decks bounce back to /deck/[slug].
    let deck = $derived(decks.load(data.slug) as LoadedDeck);

    // Effective pure mode is compiled into the deck, same rule as on
    // the saved-deck page — it only affects how fronts are displayed.
    const pureMode = $derived(deck.pureModeEnabled);

    // ── Save flow ──────────────────────────────────────────────────
    // Saving picks a simple folder and drops the `#drafts` tag — the deck
    // becomes a normal deck (and /deck becomes reachable for it).

    let dialogOpen = $state(false);

    async function saveDraftTo(folder: string): Promise<void> {
        try {
            await decks.update(deck.slug, {
                folder,
                dropFolders: [core.DRAFT_FOLDER],
            });
        } catch (error) {
            // e.g. FOLDER_RESERVED_PREFIX when the name starts with "#"
            if (core.isNscError(error)) toastStore.errorCode(error.code);
            return;
        }
        dialogOpen = false;
        void goto(resolve("/(deck)/deck/[slug]", { slug: deck.slug }));
    }

    // Moon button per card row: writes the trailing `*` via the store
    // (raw markdown stays inside storage).
    async function toggleMoon(card: { id: string; hidden: boolean }): Promise<void> {
        await decks.toggleCardHidden(deck.slug, card.id);
    }
</script>

<svelte:head>
    <title>{deck.name} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/draft/${deck.slug}`)} />
    <meta property="og:url" content={canonicalUrl(`/draft/${deck.slug}`)} />
</svelte:head>

<Page>
    <DeckManager {deck} />

    {#if deck.errors.length > 0}
        <DeckErrors errors={deck.errors} />
    {/if}

    <div class="draft-save">
        <Button variant="success" onclick={() => (dialogOpen = true)}>
            {#snippet leading()}<CheckIcon size={15} />{/snippet}
            {UI.saveDraft}
        </Button>
    </div>

    {#if deck.cards.length === 0}
        <p class="empty">{UI.draftNoCards}</p>
    {:else}
        <!-- A draft cannot be studied, so Leitner boxes would be noise:
             every card sits on one flat page. -->
        <section class="draft-section" aria-label={UI.draftAllCards}>
            <SectionLabel>{UI.draftAllCards}</SectionLabel>
            <Card class="draft-panel" padding="sm" bg="soft">
                <CardList
                    class="draft-list"
                    cards={deck.cards}
                    {pureMode}
                    deckType={deck.deckType}
                    onToggleMoon={toggleMoon}
                />
            </Card>
        </section>
    {/if}
</Page>

<FolderPickerDialog
    bind:open={dialogOpen}
    title={UI.saveDraft}
    hint={UI.saveDraftBody}
    folders={decks.simpleFolders}
    onselect={saveDraftTo}
/>

<style lang="postcss">
    .draft-save {
        margin: 0.75rem 0 1.75rem;
    }

    .empty {
        margin: 1rem 0;
        color: var(--text-muted);
        font-size: var(--fs-5);
    }

    .draft-section {
        margin-bottom: 1rem;
    }

    :global(.draft-panel) {
        min-width: 0;

        & :global(.draft-list) {
            margin: 0;
        }
    }
</style>
