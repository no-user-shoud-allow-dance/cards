<script lang="ts">
    import { resolve } from "$app/paths";
    import { BOX_COUNT } from "#lib/core/learning/leitner";
    import { boxOfCard, computeProgressRatio } from "#components/model/display";
    import { decks } from "#components/model/decks.svelte";
    import { isLoadedSet, type StudySource } from "#components/model/setView";
    import { sets } from "#components/model/sets.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import Card from "#components/shared/ui/Card.svelte";
    import ProgressBar from "#components/shared/ui/ProgressBar.svelte";
    import ResetButton from "#components/shared/ResetButton.svelte";
    import ResetProgress from "#components/shared/ResetProgress.svelte";
    import { UI } from "#messages/locale.svelte";

    interface Props {
        /** The compiled study source this hero renders: one deck or one set. */
        source: StudySource;
    }

    let { source }: Props = $props();

    const studyTimeMs = $derived(source.studyTimeMs);

    const hasProgress = $derived(source.hasProgress);

    const overviewDone = $derived(source.overviewComplete);

    const learnedCount = $derived(source.cards.filter((c) => boxOfCard(c) === BOX_COUNT).length);

    const allLearned = $derived(source.cards.length > 0 && learnedCount === source.cards.length);

    const learningRatio = $derived(computeProgressRatio(source.cards));

    // CTA target and label depend on progress and overview state — the
    // deck hero's logic verbatim; only the route targets differ per source.
    const isOverviewCta = $derived(!hasProgress && !overviewDone);

    const overviewHref = $derived(
        isLoadedSet(source)
            ? resolve("/sets/[slug]/overview", { slug: source.slug })
            : resolve("/(deck)/overview/[slug]", { slug: source.slug })
    );

    const cramHref = $derived(
        isLoadedSet(source)
            ? resolve("/sets/[slug]/cram", { slug: source.slug })
            : resolve("/(deck)/cram/[slug]", { slug: source.slug })
    );

    const ctaHref = $derived(isOverviewCta ? overviewHref : cramHref);

    const ctaLabel = $derived.by(() => {
        if (!hasProgress && !overviewDone) return UI.ctaViewCards;
        if (!hasProgress && overviewDone) return UI.startStudy;
        return UI.ctaContinue;
    });

    // Once anything was learned, the hero counts learned-of; fresh
    // sources show their card count (the deck page appends its noun
    // label, sets stay bare like the home page's SetCard).
    const countLabel = $derived.by(() => {
        if (overviewDone || hasProgress) return UI.learnedOf(learnedCount, source.cards.length);
        const count = UI.countCards(source.cards.length);
        return isLoadedSet(source) ? count : `${count} ${UI.deck}`;
    });

    // Content-hash ids of all cards — the key progress is stored under.
    const cardIds = $derived(source.cards.map((c) => c.cardId));

    // The hero's writes dispatch per source kind: one write for a deck,
    // one write per member deck for a set (the facades own the grouping).
    function skipOverview(): void {
        if (isLoadedSet(source)) void sets.markOverviewDoneAll(source.slug);
        else void decks.markOverviewDoneAll(source.slug, cardIds);
    }

    function resetAllProgress(): void {
        if (isLoadedSet(source)) void sets.resetProgress(source.slug);
        else void decks.resetCards(source.slug, cardIds);
    }
</script>

<!-- Hero CTA: the primary action is the most prominent element. -->
<Card class="hero-cta" padding="lg">
    <div class="hero-cta-inner">
        <div class="hero-cta-info">
            <span class="hero-cta-label">{UI.progressLabel}</span>
            <span class="hero-cta-count">{countLabel}</span>
            <ProgressBar ratio={learningRatio} height="5px" />
            {#if overviewDone || !hasProgress}
                <span class="hero-cta-overview">{UI.overviewState(overviewDone)}</span>
            {/if}
            {#if studyTimeMs > 0}
                <span class="hero-cta-overview">
                    {UI.studyTimeTotal(UI.studyTime(studyTimeMs))}
                </span>
            {/if}
        </div>
        {#if allLearned}
            {#if isLoadedSet(source)}
                <ResetButton
                    label={UI.resetProgress}
                    confirmText={UI.resetProgressConfirm}
                    onReset={resetAllProgress}
                />
            {:else}
                <ResetProgress {cardIds} slug={source.slug} />
            {/if}
        {:else}
            <div class="hero-cta-actions">
                <Button
                    variant={isOverviewCta ? "overview" : "primary"}
                    href={ctaHref}
                    class="hero-cta-button"
                >
                    {ctaLabel}
                    <span aria-hidden="true">→</span>
                </Button>
                {#if isOverviewCta}
                    <Button variant="secondary" class="hero-cta-skip" onclick={skipOverview}>
                        {UI.skipOverview}
                    </Button>
                {/if}
            </div>
        {/if}
    </div>
</Card>

<style lang="postcss">
    /* Card provides border, radius, bg, shadow, padding. Classes passed
       to child components (Card/Button roots) are targeted via
       :global, anchored under this component's own elements. */
    :global(.hero-cta) {
        margin-bottom: 2rem;
    }

    .hero-cta-inner {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 1.25rem;
    }

    .hero-cta-info {
        display: flex;
        flex: 1 1 200px;
        flex-direction: column;
        gap: 0.35rem;
        min-width: 0;
    }

    .hero-cta-label {
        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
    }

    .hero-cta-count {
        font-size: 1.15rem;
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    .hero-cta-overview {
        margin-top: 0.15rem;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;
    }

    .hero-cta-actions {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 0.6rem;
        flex: 0 0 auto;
    }

    /* The main CTA matches the hero's visual weight. */
    .hero-cta-actions :global(.hero-cta-button) {
        min-height: 3rem;
        padding: 0.8rem 1.6rem;
        font-size: 1rem;
    }

    /* The skip button is deliberately smaller. */
    .hero-cta-actions :global(.hero-cta-skip) {
        min-height: 2.2rem;
        padding: 0.4rem 0.9rem;
        font-size: var(--fs-3);
    }

    @media (max-width: 540px) {
        .hero-cta-inner {
            flex-direction: column;
            align-items: stretch;
        }

        .hero-cta-actions {
            width: 100%;
        }
    }
</style>
