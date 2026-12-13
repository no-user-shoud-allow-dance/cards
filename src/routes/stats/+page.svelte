<script lang="ts">
    import { onMount } from "svelte";
    import {
        Card,
        EmptyState,
        Heatmap,
        Page,
        PageHeader,
        ProblemCards,
        SectionLabel,
        Spinner,
        StatsRow,
        deckRows,
        decks,
        heatmapWeeks,
        problemRows,
        streakDays,
        totals,
        type LoadedDeck,
    } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";
    import { core, statsStore } from "#lib";

    // The statistics page reads two sources: the live compiled decks
    // (current totals + per-deck rows) and the device-local daily
    // history kk-stats (heatmap, streak, today's numbers). Both load
    // behind the ready flag — until then the page shows a spinner
    // instead of zeros.
    let ready = $state(false);

    onMount(() => {
        void Promise.all([decks.init(), statsStore.init()]).then(() => {
            ready = true;
        });
    });

    /** Weeks shown in the activity heatmap. */
    const HEATMAP_WEEKS = 12;

    /** The current local day key (fresh on every derivation read). */
    function currentDayKey() {
        return core.makeDayKey(core.nowEpochMs());
    }

    const days = $derived(statsStore.days);
    const deckList = $derived(Object.values(decks.decks));

    // The compiled decks feed every live section: the per-deck rows and
    // the „Problemkarten" selection (plan #9).
    const loadedDecks = $derived(
        deckList
            .map((deck) => decks.load(deck.slug))
            .filter((deck): deck is LoadedDeck => deck !== null)
    );

    // Header totals: study time and learned cards are live values
    // (consistent with the account page's Lernstand card); the streak
    // comes from the recorded history.
    const rows = $derived(deckRows(loadedDecks));
    const problemList = $derived(problemRows(loadedDecks));
    const totalStudyMs = $derived(loadedDecks.reduce((sum, deck) => sum + deck.studyTimeMs, 0));
    const learnedOverall = $derived(rows.reduce((sum, row) => sum + row.learned, 0));
    const historyTotals = $derived(totals(days));
    const streak = $derived(streakDays(days, currentDayKey()));
    const heatColumns = $derived(heatmapWeeks(days, HEATMAP_WEEKS, currentDayKey()));
    const todayEntry = $derived.by(() => {
        const key = currentDayKey();
        return days.find((d) => d.day === key) ?? { day: key, correct: 0, wrong: 0, timeMs: 0 };
    });
</script>

<svelte:head>
    <title>{UI.statsHeading} – NSC</title>
    <meta name="description" content={UI.statsSubtitle} />
    <link rel="canonical" href={canonicalUrl("/stats")} />
    <meta property="og:url" content={canonicalUrl("/stats")} />
</svelte:head>

<Page>
    <PageHeader title={UI.statsHeading} subtitle={UI.statsSubtitle} compact />

    {#if ready}
        <Card padding="lg" class="totals-card">
            <div class="totals">
                <div class="total">
                    <span class="total-label">{UI.statStudyTime}</span>
                    <span class="total-value">{UI.studyTime(totalStudyMs)}</span>
                </div>
                <div class="total">
                    <span class="total-label">{UI.statLearned}</span>
                    <span class="total-value">{UI.countCards(learnedOverall)}</span>
                </div>
                <p class="streak">{UI.statsStreak(streak)}</p>
            </div>
        </Card>

        <section aria-label={UI.statsToday}>
            <SectionLabel>{UI.statsToday}</SectionLabel>
            <Card padding="lg">
                <dl class="today-tiles">
                    <div class="tile">
                        <dt>{UI.right}</dt>
                        <dd>{todayEntry.correct}</dd>
                    </div>
                    <div class="tile">
                        <dt>{UI.wrong}</dt>
                        <dd>{todayEntry.wrong}</dd>
                    </div>
                    <div class="tile">
                        <dt>{UI.statStudyTime}</dt>
                        <dd>{UI.studyTime(todayEntry.timeMs)}</dd>
                    </div>
                </dl>
            </Card>
        </section>

        <section aria-label={UI.statsActivity}>
            <SectionLabel>{UI.statsActivity}</SectionLabel>
            <Card padding="lg">
                {#if days.length === 0}
                    <EmptyState message={UI.statsNoHistory} />
                {:else}
                    <Heatmap columns={heatColumns} />
                    <p class="history-summary">
                        {UI.statsDayCount(historyTotals.correct, historyTotals.wrong)}
                    </p>
                {/if}
            </Card>
        </section>

        {#if rows.length > 0}
            <section aria-label={UI.statsPerDeck}>
                <SectionLabel>{UI.statsPerDeck}</SectionLabel>
                <Card padding="lg">
                    {#each rows as row (row.slug)}
                        <StatsRow {row} />
                    {/each}
                </Card>
            </section>
        {/if}

        <ProblemCards rows={problemList} />
    {:else}
        <p class="stats-loading"><Spinner size={24} /> {UI.loadingDecks}</p>
    {/if}
</Page>

<style lang="postcss">
    /* Classes passed to Card land on the child component root, so they are
       targeted via :global. */
    :global(.totals-card) {
        margin-bottom: 1.5rem;
    }

    section {
        margin-bottom: 1.5rem;
    }

    .stats-loading {
        display: flex;
        align-items: center;
        gap: 0.55rem;

        margin: 0;
        color: var(--text-muted);
        font-size: var(--fs-4);
    }

    .totals {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 1rem 2.25rem;
    }

    .total {
        display: flex;
        flex-direction: column;
        gap: 0.15rem;
    }

    .total-label {
        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
    }

    .total-value {
        font-size: 1.15rem;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }

    .streak {
        margin: 0 0 0 auto;

        color: var(--primary);
        font-size: var(--fs-5);
        font-weight: 600;
    }

    .today-tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(6.5rem, 1fr));
        gap: 0.6rem;

        margin: 0;
    }

    .tile {
        padding: 0.55rem 0.7rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface-soft);

        & dt {
            color: var(--text-muted);
            font-size: var(--fs-2);
            font-weight: 600;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }

        & dd {
            margin: 0.15rem 0 0;

            font-size: 1rem;
            font-weight: 700;
            font-variant-numeric: tabular-nums;
        }
    }

    .history-summary {
        margin: 0.9rem 0 0;

        color: var(--text-muted);
        font-size: var(--fs-3);
    }

    @media (max-width: 540px) {
        .totals {
            gap: 0.9rem 1.5rem;
        }

        .streak {
            margin: 0;
            width: 100%;
        }
    }
</style>
