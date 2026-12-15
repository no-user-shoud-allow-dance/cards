<script lang="ts">
    import { onMount } from "svelte";
    import { resolve } from "$app/paths";
    import {
        BoxTabs,
        Card,
        CardList,
        Chip,
        Page,
        SectionLabel,
        SectionToggle,
        StudyHero,
        boxGroupsOf,
        cardEditStore,
        decks,
        MOON_BOX,
        setSectionKey,
        sets,
    } from "#components";
    import type { LoadedSet, SetDeckSummary } from "#components";
    import WarningIcon from "#components/icons/WarningIcon.svelte";
    import { foldersStore, toastStore } from "#lib";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    import SetManager from "#components/sets/SetManager.svelte";
    import SetDeckPicker from "#components/sets/SetDeckPicker.svelte";

    import { fade } from "svelte/transition";

    let { data } = $props();

    // The sets layout renders this page only when the set exists —
    // fully compiled: members, cards, summed progress and study time.
    let set = $derived(sets.load(data.slug) as LoadedSet);

    // Current members (existing decks only — ghost slugs of deleted
    // decks are compiled away and pruned on the next membership write).
    const memberSlugs = $derived(set.decks.map((deck) => deck.slug));

    let activeBox = $state<number>(1);

    // Box groups for the browse section: one per Leitner box plus the
    // moon box, derived through the shared display helper — the deck
    // page's section over the set's concatenated cards.
    const boxGroups = $derived(
        boxGroupsOf(set.cards, {
            box: (n) => UI.boxLabel(n),
            moon: UI.moonBox,
        })
    );

    const activeGroup = $derived(boxGroups.find((g) => g.box === activeBox) ?? null);

    // Both deck sections collapse through the shared SectionToggle
    // header (#56). Expansion persists per set in the kk-folders
    // record — the store's unknown-key-means-closed default applies,
    // so a set starts collapsed until the user expands it. The store
    // loads like the home page's init: unawaited, before first paint.
    onMount(() => {
        void foldersStore.init();
    });

    const membersKey = $derived(setSectionKey(set.slug, "members"));
    const pickerKey = $derived(setSectionKey(set.slug, "picker"));
    const membersOpened = $derived(foldersStore.openedOf(membersKey));
    const pickerOpened = $derived(foldersStore.openedOf(pickerKey));
    const membersId = $derived(`set-members-${set.slug}`);
    const pickerId = $derived(`set-picker-${set.slug}`);

    function studyTimeNote(summary: SetDeckSummary): string {
        return UI.studyTimeTotal(UI.studyTime(summary.studyTimeMs));
    }

    // Moon button per card row: writes the member deck's trailing `*`
    // through the slug-parametrized store (raw markdown stays inside
    // storage).
    async function toggleMoon(card: { deckSlug: string; id: string }): Promise<void> {
        await decks.toggleCardHidden(card.deckSlug, card.id);
    }

    // Pencil button per card row: opens the quick-edit dialog on the
    // card's member deck (D5 — the write target is the member, the
    // set's compiled views update reactively after save).
    function editCard(card: { deckSlug: string; id: string }): void {
        cardEditStore.open(card.deckSlug, card);
    }

    // Toggling one checkbox persists the whole membership immediately.
    async function toggleMember(slug: string): Promise<void> {
        const next = memberSlugs.includes(slug)
            ? memberSlugs.filter((s) => s !== slug)
            : [...memberSlugs, slug];
        const ok = await sets.setDecks(set.slug, next);
        // The picker's type lock prevents this; the facade is the guard.
        if (!ok) toastStore.error(UI.setCreateTypeHint);
    }
</script>

<svelte:head>
    <title>{set.name} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/sets/${set.slug}`)} />
    <meta property="og:url" content={canonicalUrl(`/sets/${set.slug}`)} />
</svelte:head>

<Page>
    <SetManager {set} />

    {#if set.cards.length > 0}
        <!-- The shared study hero — the deck page's component over the
             set's summed progress; its actions dispatch per member deck
             through the sets facade. An empty set gets no hero (deck
             parity: the hero renders only when cards exist). -->
        <StudyHero source={set} />
    {/if}

    <section class="members" aria-label={UI.setCardsInSet}>
        <SectionToggle
            opened={membersOpened}
            onToggle={() => void foldersStore.toggle(membersKey)}
            id={membersId}
        >
            {#snippet label()}
                {UI.setCardsInSet}
            {/snippet}
            {#snippet meta()}
                · {UI.deckCountLabel(set.decks.length)}
            {/snippet}
        </SectionToggle>
        {#if membersOpened}
            <div id={membersId} in:fade={{ duration: 150 }} out:fade={{ duration: 150 }}>
                {#if set.decks.length === 0}
                    <p class="empty">{UI.setEmpty}</p>
                {:else}
                    <ul class="member-list">
                        {#each set.decks as deck (deck.slug)}
                            <li class="member-row">
                                <a
                                    class="member-name"
                                    href={resolve("/(deck)/deck/[slug]", { slug: deck.slug })}
                                >
                                    {deck.name}
                                </a>
                                <span class="member-meta">
                                    <!-- The member's folder as a link to its page
                                         (#47's route) — muted like the meta, the
                                         member-name hover. -->
                                    <a
                                        class="member-folder"
                                        href={resolve("/folder/[name]", {
                                            name: encodeURIComponent(deck.folder),
                                        })}
                                        aria-label={UI.openFolderPage(deck.folder)}
                                    >
                                        {deck.folder}
                                    </a>
                                    {UI.countCards(deck.count)}
                                    {#if deck.learnedCount > 0}
                                        {UI.learnedOf(deck.learnedCount, deck.count)}
                                    {/if}
                                    {#if deck.hasErrors}
                                        <Chip tone="warning" size="sm">
                                            <WarningIcon size={14} />
                                        </Chip>
                                    {/if}
                                </span>
                                {#if deck.studyTimeMs > 0}
                                    <span class="member-time">{studyTimeNote(deck)}</span>
                                {/if}
                            </li>
                        {/each}
                    </ul>
                {/if}
            </div>
        {/if}
    </section>

    {#if set.cards.length > 0 && set.deckType !== undefined}
        <!-- Box overview: the deck page's browse section, 1:1 over the
             set's concatenated cards. The deckType check is implied by
             the card count (the type lock compiles from the first
             member) — the browse rows need it narrowed; an empty set
             shows no section (deck-page parity). -->
        <section class="box-section" aria-label={UI.browseCards}>
            <SectionLabel>{UI.browseCards}</SectionLabel>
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
                                        ? UI.noCardsInMoonBox
                                        : UI.noCardsInBox}
                                </p>
                            {:else}
                                <CardList
                                    class="box-list"
                                    cards={activeGroup.cards}
                                    deckType={set.deckType}
                                    onToggleMoon={toggleMoon}
                                    onEditCard={editCard}
                                />
                            {/if}
                        </div>
                    {/key}
                </div>
            </Card>
        </section>
    {/if}

    <section class="picker" aria-label={UI.setAddDecks}>
        <SectionToggle
            opened={pickerOpened}
            onToggle={() => void foldersStore.toggle(pickerKey)}
            id={pickerId}
        >
            {#snippet label()}
                {UI.setAddDecks}
            {/snippet}
            {#snippet meta()}
                · {UI.deckCountLabel(sets.pickerRows.length)}
            {/snippet}
        </SectionToggle>
        {#if pickerOpened}
            <!-- Collapsed, the picker's checked rows and type lock keep
                 working — that state lives here and in the facade, not
                 in the section. -->
            <div id={pickerId} in:fade={{ duration: 150 }} out:fade={{ duration: 150 }}>
                <SetDeckPicker
                    rows={sets.pickerRows}
                    checked={memberSlugs}
                    lockedType={set.deckType}
                    onToggle={(slug) => void toggleMember(slug)}
                />
            </div>
        {/if}
    </section>
</Page>

<style lang="postcss">
    .members {
        margin-bottom: 2rem;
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

    .picker {
        margin-bottom: 1rem;
    }

    .empty {
        margin: 1rem 0;
        color: var(--text-muted);
        font-size: var(--fs-5);
    }

    .member-list {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;

        margin: 0;
        padding: 0;
        list-style: none;
    }

    .member-row {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.25rem 0.75rem;

        padding: 0.55rem 0.7rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
    }

    .member-name {
        font: var(--font-display);
        font-size: 1.02rem;
        line-height: 1.35;
        overflow-wrap: anywhere;

        color: var(--text);
        text-decoration: none;

        &:hover {
            color: var(--primary);
        }
    }

    .member-meta {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.4rem;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;
    }

    /* Muted with the member-name hover — the folder stays meta, the
       color signals the link. */
    .member-folder {
        color: inherit;
        text-decoration: none;

        &:hover {
            color: var(--primary);
        }
    }

    .member-time {
        margin-left: auto;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;
        white-space: nowrap;
    }
</style>
