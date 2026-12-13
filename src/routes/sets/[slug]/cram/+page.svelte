<script lang="ts">
    import { onMount } from "svelte";
    import {
        BoxStrip,
        DeckEmpty,
        FlashCard,
        SessionComplete,
        StatusBar,
        StudyControls,
        StudyLayout,
        TypedReveal,
        sets,
        useCramSession,
        useMediaQuery,
        useStudyTime,
    } from "#components";
    import type { LoadedSet } from "#components";
    import { messages, toastStore, type CardId } from "#lib";
    import { canonicalUrl } from "#messages/seo";
    import { UI } from "#messages/locale.svelte";

    let { data } = $props();

    // The sets layout renders this page only when the set exists and
    // has cards; empty sets bounce back to the set page.
    let set = $derived(sets.load(data.slug) as LoadedSet);

    const session = useCramSession(() => sets.load(data.slug));

    // Active learning time: attributed per deck — the bucket of the
    // current card's deck fills, the set slug is only the fallback.
    const studyTime = useStudyTime(() => session.currentCard?.deckSlug ?? data.slug);
    studyTime.observe(session);

    // On mobile the box overview moves below the controls.
    const isMobile = useMediaQuery("(max-width: 700px)");

    function handleKeydown(event: KeyboardEvent): void {
        session.handleKeydown(event);
    }

    onMount(() => {
        session.start();
    });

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

    function flashGrade(right: boolean): void {
        flash = right ? "right" : "wrong";
        clearTimeout(flashTimer);
        flashTimer = setTimeout(() => (flash = null), 150);
    }

    function answer(right: boolean): void {
        flashGrade(right);
        session.answer(right);
    }

    // Typing mode: the submit grades — the verdict drives the flash and
    // toast; a wrong answer additionally keeps the reveal up (the session
    // owns that state).
    function submitTyped(): void {
        const verdict = session.submitTyped();
        if (verdict === null) return;
        flashGrade(verdict !== "wrong");
        if (verdict === "correct") toastStore.success(messages.UI.typedCorrect);
        else if (verdict === "close") toastStore.success(messages.UI.typedClose);
    }

    // The session's card ids grouped per member deck — the completion
    // screen sums over the set and resets per deck.
    const cardIdsByDeck = $derived.by(() => {
        const grouped: Record<string, CardId[]> = {};
        for (const card of set.cards) {
            (grouped[card.deckSlug] ??= []).push(card.cardId);
        }
        return grouped;
    });
</script>

<svelte:head>
    <title>{UI.titleCram} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/sets/${data.slug}/cram`)} />
    <meta property="og:url" content={canonicalUrl(`/sets/${data.slug}/cram`)} />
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
        {#if set.cards.length === 0}
            <DeckEmpty />
        {:else if session.typing && session.typedReveal}
            <!-- The wrong answer's reveal shows before everything else —
                 even over the finished state (the last card's reveal). -->
            <TypedReveal reveal={session.typedReveal} />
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
        {:else if session.finished}
            <SessionComplete
                slug={data.slug}
                cardIds={set.cards.map((c) => c.cardId)}
                {cardIdsByDeck}
                empty={session.totalCards === 0}
            />
        {:else}
            <DeckEmpty text={UI.emptyNoCards} />
        {/if}
    {/snippet}

    {#snippet bottom()}
        {#if session.currentCard || session.typedReveal}
            <StudyControls
                revealed={session.revealed}
                canGoBack={session.undoStack.length > 0}
                onGoBack={session.undo}
                onFlip={session.toggleFlip}
                onWrong={() => answer(false)}
                onRight={() => answer(true)}
                onHelp={session.openHelpSearch}
                onMnemonic={session.openMnemonicSearch}
                typing={{
                    active: session.typing,
                    value: session.typedValue,
                    reveal: session.typedReveal !== null,
                    onToggle: session.toggleTyping,
                    onInput: session.setTyped,
                    onSubmit: submitTyped,
                    onClear: session.clearTyped,
                    onAdvance: session.dismissTyped,
                }}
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
