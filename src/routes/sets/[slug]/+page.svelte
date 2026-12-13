<script lang="ts">
    import { resolve } from "$app/paths";
    import {
        Card,
        Chip,
        Page,
        SectionLabel,
        ProgressBar,
        computeProgressRatio,
        sets,
    } from "#components";
    import type { LoadedSet, SetDeckSummary } from "#components";
    import WarningIcon from "#components/icons/WarningIcon.svelte";
    import { toastStore } from "#lib";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    import SetManager from "#components/sets/SetManager.svelte";
    import SetDeckPicker from "#components/sets/SetDeckPicker.svelte";

    let { data } = $props();

    // The sets layout renders this page only when the set exists —
    // fully compiled: members, cards, summed progress and study time.
    let set = $derived(sets.load(data.slug) as LoadedSet);

    const learningRatio = $derived(computeProgressRatio(set.cards));

    // Current members (existing decks only — ghost slugs of deleted
    // decks are compiled away and pruned on the next membership write).
    const memberSlugs = $derived(set.decks.map((deck) => deck.slug));

    function studyTimeNote(summary: SetDeckSummary): string {
        return UI.studyTimeTotal(UI.studyTime(summary.studyTimeMs));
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
        <!-- Progress hero: summed over the member decks (the deck page's
             hero, without its actions — those live in SetManager). -->
        <Card class="hero" padding="lg">
            <div class="hero-info">
                <span class="hero-label">{UI.setLearnProgress}</span>
                <span class="hero-count">{UI.learnedOf(set.learnedCount, set.totalCount)}</span>
                <ProgressBar ratio={learningRatio} height="5px" />
                <span class="hero-note">{UI.overviewState(set.overviewComplete)}</span>
                {#if set.studyTimeMs > 0}
                    <span class="hero-note">
                        {UI.studyTimeTotal(UI.studyTime(set.studyTimeMs))}
                    </span>
                {/if}
            </div>
        </Card>
    {/if}

    <section class="members" aria-label={UI.setCardsInSet}>
        <SectionLabel>{UI.setCardsInSet}</SectionLabel>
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
    </section>

    <section class="picker" aria-label={UI.setAddDecks}>
        <SectionLabel>{UI.setAddDecks}</SectionLabel>
        <SetDeckPicker
            rows={sets.pickerRows}
            checked={memberSlugs}
            lockedType={set.deckType}
            onToggle={(slug) => void toggleMember(slug)}
        />
    </section>
</Page>

<style lang="postcss">
    :global(.hero) {
        margin-bottom: 2rem;
    }

    .hero-info {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        min-width: 0;
    }

    .hero-label {
        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    .hero-count {
        font-size: 1.15rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    .hero-note {
        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;
    }

    .members {
        margin-bottom: 2rem;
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

    .member-time {
        margin-left: auto;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;
        white-space: nowrap;
    }
</style>
