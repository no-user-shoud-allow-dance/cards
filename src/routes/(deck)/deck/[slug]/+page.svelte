<script lang="ts">
    import {
        BoxTabs,
        Card,
        CardList,
        DeckErrors,
        DeckManager,
        Page,
        ResetButton,
        ResetProgress,
        SectionLabel,
        StudyHero,
        TagSection,
        boxOfCard,
        decks,
    } from "#components";
    import type { BoxGroup, LoadedDeck } from "#components";
    import { BOX_COUNT, messages } from "#lib";
    import { canonicalUrl } from "#messages/seo";

    import { fade } from "svelte/transition";

    let { data } = $props();
    // The (deck) layout renders this page only when the deck exists —
    // fully compiled: content, folders, progress and study time.
    let deck = $derived(decks.load(data.slug) as LoadedDeck);

    const studyTimeMs = $derived(deck.studyTimeMs);

    // Effective pure mode, compiled into the deck: the per-deck kk-state
    // override wins, else the global settings default applies.
    const pureMode = $derived(deck.pureModeEnabled);

    const hasProgress = $derived(deck.hasProgress);

    const overviewDone = $derived(deck.overviewComplete);

    let activeBox = $state<number>(1);

    // Box key of the moon box: 0 is unused by the Leitner boxes (1..BOX_COUNT).
    const MOON_BOX = 0;

    const boxGroups = $derived.by((): BoxGroup[] => {
        const groups: BoxGroup[] = [];
        for (let b = 1; b <= BOX_COUNT; b++) {
            groups.push({
                box: b,
                label: messages.UI.boxLabel(b),
                cards: deck.cards.filter((c) => boxOfCard(c) === b),
            });
        }
        // The moon box lists every mooned card (trailing `*`); the tab shows
        // only the count, the label stays as the accessible name.
        groups.push({
            box: MOON_BOX,
            label: messages.UI.moonBox,
            cards: deck.cards.filter((c) => c.hidden),
            moon: true,
        });
        return groups;
    });

    const activeGroup = $derived(boxGroups.find((g) => g.box === activeBox) ?? null);

    // Content-hash ids of all cards — the key progress is stored under.
    const cardIds = $derived(deck.cards.map((c) => c.cardId));

    // Moon button per card row: writes the trailing `*` via the store
    // (raw markdown stays inside storage) and confirms with a toast.
    // Structural type: the #components barrel's `FlashCard` name is merged
    // with the FlashCard component, so the interface isn't reachable there.
    async function toggleMoon(card: { id: string; hidden: boolean }): Promise<void> {
        await decks.toggleCardHidden(deck.slug, card.id);
    }
</script>

<svelte:head>
    <title>{deck.name} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/deck/${deck.slug}`)} />
    <meta property="og:url" content={canonicalUrl(`/deck/${deck.slug}`)} />
</svelte:head>

<Page>
    <DeckManager {deck} />

    {#if deck.errors.length > 0}
        <DeckErrors errors={deck.errors} />
    {/if}

    {#if deck.cards.length === 0}
        <p class="empty">{messages.UI.emptyDeck}</p>
    {:else}
        <!-- The shared study hero — the set page renders the same
             component over its summed progress. Drafts never reach
             this page — the (deck) layout bounces them to /draft/[slug]. -->
        <StudyHero source={deck} />

        <!-- Tag-filtered sessions: one chip per tag starts the cram
             session restricted to that tag's cards. Hidden entirely for
             decks without tags. -->
        {#if deck.tags.length > 0}
            <TagSection slug={deck.slug} tags={deck.tags} />
        {/if}

        <!-- Box overview: browse cards by Leitner box -->
        <section class="box-section" aria-label={messages.UI.browseCards}>
            <SectionLabel>{messages.UI.browseCards}</SectionLabel>
            <BoxTabs groups={boxGroups} bind:activeBox />

            <Card class="box-panel" padding="sm" bg="soft">
                <div
                    role="tabpanel"
                    id="box-panel"
                    aria-labelledby="box-panel-tab-{activeBox}"
                    tabindex="0"
                >
                    {#key activeBox}
                        <div in:fade={{ duration: 200 }}>
                            {#if !activeGroup || activeGroup.cards.length === 0}
                                <p class="empty">
                                    {activeGroup?.box === MOON_BOX
                                        ? messages.UI.noCardsInMoonBox
                                        : messages.UI.noCardsInBox}
                                </p>
                            {:else}
                                <CardList
                                    class="box-list"
                                    cards={activeGroup.cards}
                                    {pureMode}
                                    deckType={deck.deckType}
                                    onToggleMoon={toggleMoon}
                                />
                            {/if}
                        </div>
                    {/key}
                </div>
            </Card>
        </section>

        {#if hasProgress || overviewDone || studyTimeMs > 0}
            <div class="reset-actions">
                {#if overviewDone}
                    <ResetButton
                        variant="neutral"
                        label={messages.UI.resetOverview}
                        confirmText={messages.UI.resetOverviewConfirm}
                        onReset={() => {
                            void decks.clearOverview(
                                deck.slug,
                                deck.cards.map((c) => c.cardId)
                            );
                        }}
                    />
                {/if}
                {#if hasProgress}
                    <ResetProgress {cardIds} slug={deck.slug} />
                {/if}
                {#if studyTimeMs > 0}
                    <ResetButton
                        label={messages.UI.resetStudyTime}
                        confirmText={messages.UI.resetStudyTimeConfirm}
                        onReset={() => void decks.resetStudyTime(deck.slug)}
                    />
                {/if}
            </div>
        {/if}
    {/if}
</Page>

<style lang="postcss">
    .empty {
        margin: 1rem 0;
        color: var(--text-muted);
        font-size: var(--fs-5);
    }

    .box-section {
        margin-bottom: 1rem;
    }

    /* Card provides border, radius, bg-soft, padding. */
    :global(.box-panel) {
        min-width: 0;

        & :global(.box-list) {
            margin: 0;
        }
    }

    .reset-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;

        margin-top: 1.25rem;
    }
</style>
