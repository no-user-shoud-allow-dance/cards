<script lang="ts">
    import { UI } from "#messages/locale.svelte";
    import type { HeatCell } from "#components/model/statsView";

    // The activity heatmap: one column per week, seven rows Mon…Sun.
    // Intensity is a deterministic 0…4 level of the day's answer count,
    // tinted through --primary via color-mix (no hardcoded colors); days
    // after today render as invisible placeholders. The grid itself is
    // compiled by statsView.heatmapWeeks — this component only renders.
    let { columns }: { columns: HeatCell[][] } = $props();

    /** Deterministic intensity level 0…4 for a day's answer count. */
    function levelOf(count: number): number {
        if (count <= 0) return 0;
        return Math.min(4, Math.ceil(Math.log2(count + 1)));
    }
</script>

<div class="heatmap" role="img" aria-label={UI.statsActivity}>
    {#each columns as column, c (c)}
        <div class="heatmap-col">
            {#each column as cell (cell.day)}
                {#if cell.future}
                    <span class="cell future" aria-hidden="true"></span>
                {:else}
                    <span
                        class="cell level-{levelOf(cell.correct + cell.wrong)}"
                        title="{cell.day} · {UI.statsDayCount(cell.correct, cell.wrong)}"
                        aria-label="{cell.day}: {UI.statsDayCount(cell.correct, cell.wrong)}"
                    ></span>
                {/if}
            {/each}
        </div>
    {/each}
</div>

<style lang="postcss">
    .heatmap {
        display: flex;
        gap: 3px;

        overflow-x: auto;
        padding-bottom: 0.25rem;
    }

    .heatmap-col {
        display: flex;
        flex: 0 0 auto;
        flex-direction: column;
        gap: 3px;
    }

    .cell {
        width: 12px;
        height: 12px;

        border-radius: var(--radius-sm);

        background: var(--surface-soft);

        /* Days after today keep the grid shape without drawing a cell. */
        &.future {
            background: transparent;
        }

        /* Intensity grades over the primary tone; level 0 is the empty day. */
        &.level-1 {
            background: color-mix(in srgb, var(--primary) 25%, var(--surface-soft));
        }

        &.level-2 {
            background: color-mix(in srgb, var(--primary) 45%, var(--surface-soft));
        }

        &.level-3 {
            background: color-mix(in srgb, var(--primary) 70%, var(--surface));
        }

        &.level-4 {
            background: var(--primary);
        }
    }
</style>
