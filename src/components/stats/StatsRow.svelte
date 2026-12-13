<script lang="ts">
    import { resolve } from "$app/paths";
    import BoxStrip from "#components/learning/BoxStrip.svelte";
    import ProgressBar from "#components/shared/ui/ProgressBar.svelte";
    import { UI } from "#messages/locale.svelte";
    import type { StatsDeckRow } from "#components/model/statsView";

    // One per-deck row of the "Pro Stapel" table. The values are
    // compiled live from the loaded deck (statsView.deckRows) — the
    // device-local history stays global, only current deck state is
    // per-deck. The deck name links to its deck page.
    let { row }: { row: StatsDeckRow } = $props();

    const ratio = $derived(row.total > 0 ? row.learned / row.total : 0);
</script>

<div class="stats-row">
    <a class="deck-link" href={resolve("/(deck)/deck/[slug]", { slug: row.slug })}>{row.name}</a>
    <span class="learned">{UI.learnedOf(row.learned, row.total)}</span>
    <ProgressBar {ratio} />
    <BoxStrip counts={row.boxCounts} />
    <span class="study-time">{UI.studyTime(row.studyTimeMs)}</span>
    <span class="lapses">{UI.lapse}: {row.lapses}</span>
</div>

<style lang="postcss">
    .stats-row {
        display: grid;
        grid-template-columns:
            minmax(7rem, 1.2fr) auto minmax(5rem, 0.8fr) minmax(6rem, 1fr)
            auto auto;
        align-items: center;
        gap: 0.6rem 1rem;

        padding: 0.55rem 0;

        border-top: 1px solid var(--border);

        font-size: var(--fs-3);
        font-variant-numeric: tabular-nums;

        &:first-child {
            border-top: none;
        }
    }

    .deck-link {
        min-width: 0;

        overflow-wrap: anywhere;

        color: var(--primary);
        font-weight: 600;
        text-decoration: none;

        &:hover {
            text-decoration: underline;
        }
    }

    .learned {
        color: var(--text-muted);
        white-space: nowrap;
    }

    .study-time,
    .lapses {
        color: var(--text-muted);
        white-space: nowrap;
    }

    .lapses {
        text-align: right;
    }

    @media (max-width: 540px) {
        .stats-row {
            grid-template-columns: 1fr auto;
            row-gap: 0.45rem;
        }

        .deck-link {
            grid-column: 1 / -1;
        }

        .learned {
            order: 1;
        }

        /* The progress bar takes the full second row. */
        .stats-row > :global(.progress-track) {
            grid-column: 1 / -1;
            order: 2;
        }

        .stats-row > :global(.box-strip) {
            grid-column: 1 / -1;
            order: 3;
        }

        .study-time {
            order: 4;
        }

        .lapses {
            order: 5;
        }
    }
</style>
