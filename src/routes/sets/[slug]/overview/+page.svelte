<script lang="ts">
    import { onMount } from "svelte";
    import {
        DeckEmpty,
        FlashCard,
        OverviewComplete,
        ProgressBar,
        StudyControls,
        StudyLayout,
        cardEditStore,
        sets,
        useOverviewSession,
    } from "#components";
    import type { LoadedSet } from "#components";
    import { messages, toastStore } from "#lib";
    import { canonicalUrl } from "#messages/seo";

    let { data } = $props();

    // The sets layout renders this page only when the set exists and
    // has cards; empty sets bounce back to the set page.
    let set = $derived(sets.load(data.slug) as LoadedSet);

    const session = useOverviewSession(
        () => sets.load(data.slug),
        () => session.currentCard?.deckSlug ?? data.slug
    );

    onMount(() => {
        // The sets layout mounts this page only after the stores are
        // loaded, so the session can start right away.
        session.start();
    });

    // Moon button: toggles the trailing `*` on the current card. The
    // overview keeps mooned cards visible — only the marker changes.
    async function moonCurrent(): Promise<void> {
        if (!session.currentCard) return;
        const wasHidden = session.hidden;
        await session.moonCurrent();
        toastStore.success(wasHidden ? messages.UI.wake : messages.UI.mooned);
    }

    // Quick-edit pencil: opens the card-line dialog on the current
    // card's member deck (D5 — the moon's dispatch seam); the set's
    // compiled views update reactively after save.
    function editCurrent(): void {
        if (!session.currentCard) return;
        cardEditStore.open(session.currentCard.deckSlug, session.currentCard);
    }
</script>

<svelte:head>
    <title>{messages.UI.titleOverview} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/sets/${data.slug}/overview`)} />
    <meta property="og:url" content={canonicalUrl(`/sets/${data.slug}/overview`)} />
</svelte:head>

<svelte:window onkeydown={session.handleKeydown} />

<StudyLayout>
    {#snippet top()}
        {#if session.currentCard}
            <div class="overview-banner">{messages.UI.overviewBanner}</div>
            <div class="overview-progress">
                <span class="overview-progress-label">
                    {messages.UI.cardsViewed(session.seenCount, session.totalCards)}
                </span>
                <span class="overview-progress-bar">
                    <ProgressBar ratio={session.progressRatio} color="overview" />
                </span>
            </div>
        {/if}
    {/snippet}

    {#snippet center()}
        {#if set.cards.length === 0}
            <DeckEmpty />
        {:else if session.finished}
            <OverviewComplete slug={data.slug} totalCards={session.totalCards} isSet />
        {:else if session.currentCard}
            {#key session.currentCardId}
                <FlashCard
                    frontText={session.frontText}
                    backText={session.backText}
                    contextText={session.contextText}
                    tags={session.tags}
                    mooned={session.hidden}
                    image={session.image}
                    onclick={session.next}
                    onMoon={moonCurrent}
                    onEditCard={editCurrent}
                />
            {/key}
        {:else}
            <DeckEmpty text={messages.UI.emptyNoCards} />
        {/if}
    {/snippet}

    {#snippet bottom()}
        {#if session.currentCard}
            <StudyControls
                revealed={true}
                isOverview={true}
                canGoBack={session.canGoBack}
                onGoBack={session.goBack}
                onNext={session.next}
            />
        {/if}
    {/snippet}
</StudyLayout>

<style lang="postcss">
    .overview-banner {
        padding: 0.5rem 0.85rem;

        border: 1px solid var(--overview-border);
        border-radius: var(--radius-md);

        background: var(--overview-soft);
        color: var(--overview);

        font-size: var(--fs-3);
        font-weight: 600;
        text-align: center;
    }

    .overview-progress {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;

        margin-top: 0.6rem;
    }

    .overview-progress-label {
        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    .overview-progress-bar {
        display: block;
        --progress-color: var(--overview);
    }
</style>
