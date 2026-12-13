<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import {
        BoxStrip,
        DeckEmpty,
        FlashCard,
        SessionComplete,
        StatusBar,
        StudyControls,
        StudyLayout,
        TypedReveal,
        decks,
        useCramSession,
        useMediaQuery,
        useStudyTime,
    } from "#components";
    import type { LoadedDeck } from "#components";
    import { messages, toastStore } from "#lib";
    import { canonicalUrl } from "#messages/seo";
    import { UI } from "#messages/locale.svelte";

    let { data } = $props();

    // The (deck) layout renders this page only when the deck exists.
    let deck = $derived(decks.load(data.slug) as LoadedDeck);

    // A tag-filtered run (deep link `?tag=` from the deck page): the
    // session restricts itself to that tag's cards; the URL stays the
    // single source of the filter (back button works).
    const session = useCramSession(() => decks.load(data.slug), {
        tag: () => page.url.searchParams.get("tag"),
    });

    // Active learning time: every learning action resets the inactivity
    // pause; the measured time is flushed through the facade.
    const studyTime = useStudyTime(() => data.slug);
    studyTime.observe(session);

    // On mobile the box overview moves from the top (above the progress
    // bar) to the bottom, above the controls.
    const isMobile = useMediaQuery("(max-width: 700px)");

    function handleKeydown(event: KeyboardEvent): void {
        session.handleKeydown(event);
    }

    onMount(() => {
        session.start();
    });

    // Moon button: hides the current card (trailing `*`) and advances
    // the queue; the store keeps the raw markdown inside storage.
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
</script>

<svelte:head>
    <title>{messages.UI.titleCram} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/cram/${data.slug}`)} />
    <meta property="og:url" content={canonicalUrl(`/cram/${data.slug}`)} />
</svelte:head>

<svelte:window onkeydown={handleKeydown} />

<StudyLayout fullHeight>
    {#snippet top()}
        {#if session.currentCard}
            {#if session.tag}
                <!-- The learner must see what the session is restricted to. -->
                <div class="tag-banner">{messages.UI.tagSessionOf(session.tag)}</div>
            {/if}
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
        {#if deck.cards.length === 0}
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
                cardIds={deck.cards.map((c) => c.cardId)}
                tag={session.tag}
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

<style lang="postcss">
    /* The active tag restriction, in the tag chips' folder tones. */
    .tag-banner {
        margin-bottom: 0.6rem;
        padding: 0.5rem 0.85rem;

        border: 1px solid var(--chip-folder-border);
        border-radius: var(--radius-md);

        background: var(--chip-folder-bg);
        color: var(--chip-folder-fg);

        font-size: var(--fs-3);
        font-weight: 600;
        text-align: center;
    }
</style>
