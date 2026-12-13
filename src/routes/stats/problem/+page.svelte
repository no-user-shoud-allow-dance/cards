<script lang="ts">
    import { onMount } from "svelte";
    import {
        BoxStrip,
        EmptyState,
        FlashCard,
        PROBLEM_SLUG,
        SessionComplete,
        Spinner,
        StatusBar,
        StudyControls,
        StudyLayout,
        decks,
        problemRows,
        problemSessionSource,
        useCramSession,
        useMediaQuery,
        useStudyTime,
        type LoadedDeck,
        type ProblemRow,
    } from "#components";
    import { messages, toastStore } from "#lib";
    import { canonicalUrl } from "#messages/seo";
    import { UI } from "#messages/locale.svelte";

    // The remediation session („Problemrunde", plan #9) studies the
    // live „Problemkarten" selection: a set-shaped source synthesized
    // from the compiled decks — slug "problem", the cards keep their
    // own deckSlugs, so every write (grading, undo, moon, study time)
    // dispatches to the card's deck. The source is rebuilt on every
    // answer, so cards that graduate (or decks that vanish) leave the
    // queue reactively — the Sets pattern.
    const loadedDecks = $derived.by((): LoadedDeck[] => {
        const out: LoadedDeck[] = [];
        for (const deck of Object.values(decks.decks)) {
            const loaded = decks.load(deck.slug);
            if (loaded) out.push(loaded);
        }
        return out;
    });
    const rows = $derived(problemRows(loadedDecks));
    const source = $derived(
        rows.length === 0 ? null : problemSessionSource(rows, UI.problemSessionTitle)
    );

    const session = useCramSession(() => source);

    // Active learning time is attributed to the deck of the current
    // card (per-slug buckets); without a current card there is no
    // bucket — nothing is credited.
    const studyTime = useStudyTime(() => session.currentCard?.deckSlug ?? "");
    studyTime.observe(session);

    // On mobile the box overview moves below the controls.
    const isMobile = useMediaQuery("(max-width: 700px)");

    // Session snapshot for the completion screen: the problem rows as
    // they were when the session started. The live selection empties
    // as cards graduate, so the celebration needs its own card list.
    let sessionRows = $state<ProblemRow[]>([]);
    let ready = $state(false);

    onMount(() => {
        void decks.init().then(() => {
            sessionRows = rows;
            session.start();
            ready = true;
        });
    });

    // The snapshot's cards, compiled live: deck deletions and edits
    // drop out, current boxes stay fresh.
    const completedCards = $derived(
        sessionRows.flatMap(
            (row) => decks.load(row.deck.slug)?.cards.filter((c) => c.id === row.card.id) ?? []
        )
    );

    // The last problem card graduates (box 6) a tick AFTER its answer
    // — the queue's synchronous pick still saw it in the stale source
    // and re-picked it, so `finished` never flips. An emptied live
    // selection ends the session exactly like `finished` would: the
    // remediation worked.
    const problemSetEmptied = $derived(ready && sessionRows.length > 0 && rows.length === 0);

    function handleKeydown(event: KeyboardEvent): void {
        session.handleKeydown(event);
    }

    // Moon button: hides the current card and advances the queue; the
    // store keeps the raw markdown inside storage.
    async function moonCurrent(): Promise<void> {
        if (!session.currentCard) return;
        await session.moonCurrent();
        toastStore.success(messages.UI.mooned);
    }

    // H16: grade flash on the card edge for ~150ms after answering.
    let flash = $state<"right" | "wrong" | null>(null);
    let flashTimer: ReturnType<typeof setTimeout> | undefined;

    function answer(right: boolean): void {
        flash = right ? "right" : "wrong";
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => (flash = null), 150);
        session.answer(right);
    }
</script>

<svelte:head>
    <title>{UI.problemSessionTitle} – NSC</title>
    <link rel="canonical" href={canonicalUrl("/stats/problem")} />
    <meta property="og:url" content={canonicalUrl("/stats/problem")} />
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

<StudyLayout fullHeight>
    {#snippet top()}
        {#if session.currentCard}
            {#if !isMobile.matches}
                <BoxStrip
                    variant="labeled"
                    counts={session.boxCounts}
                    currentBox={session.currentBox}
                />
            {/if}
            <StatusBar
                learnedCount={session.learnedCount}
                totalCards={session.totalCards}
                boxCounts={session.boxCounts}
            />
        {/if}
    {/snippet}

    {#snippet center()}
        {#if !ready}
            <p class="problem-loading"><Spinner size={24} /> {UI.loadingDecks}</p>
        {:else if session.currentCard}
            {#key session.currentCardId}
                <FlashCard
                    frontText={session.frontText}
                    backText={session.backText}
                    contextText={session.contextText}
                    tags={session.currentCard?.tags ?? []}
                    image={session.image}
                    flipped={session.revealed}
                    onFlip={session.toggleFlip}
                    onMoon={moonCurrent}
                    mooned={session.currentHidden}
                    {flash}
                />
            {/key}
        {:else if session.finished || problemSetEmptied}
            <SessionComplete
                slug={PROBLEM_SLUG}
                cardIds={completedCards.map((card) => card.cardId)}
                problemCards={completedCards}
                empty={sessionRows.length === 0}
            />
        {:else}
            <EmptyState message={UI.problemCardsEmpty} />
        {/if}
    {/snippet}

    {#snippet bottom()}
        {#if session.currentCard}
            <StudyControls
                revealed={session.revealed}
                canGoBack={session.undoStack.length > 0}
                onGoBack={session.undo}
                onFlip={session.toggleFlip}
                onWrong={() => answer(false)}
                onRight={() => answer(true)}
                onHelp={session.openHelpSearch}
                onMnemonic={session.openMnemonicSearch}
            />
            {#if isMobile.matches}
                <BoxStrip
                    variant="labeled"
                    counts={session.boxCounts}
                    currentBox={session.currentBox}
                />
            {/if}
        {/if}
    {/snippet}
</StudyLayout>

<style lang="postcss">
    .problem-loading {
        display: flex;
        align-items: center;
        gap: 0.55rem;

        margin: 0;
        color: var(--text-muted);
        font-size: var(--fs-4);
    }
</style>
