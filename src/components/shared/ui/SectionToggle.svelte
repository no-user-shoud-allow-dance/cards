<script lang="ts">
    import type { Snippet } from "svelte";
    import SectionLabel from "#components/shared/ui/SectionLabel.svelte";

    let {
        opened,
        onToggle,
        id,
        label,
        meta,
    }: {
        /** Expansion state — persisted by the caller (kk-folders). */
        opened: boolean;
        onToggle: () => void;
        /** The toggled content's element id — the aria-controls wiring. */
        id: string;
        /** The header's left content: the section title, or its link. */
        label: Snippet;
        /** Optional suffix inside the toggle (e.g. `· 3 Stapel`). */
        meta?: Snippet;
    } = $props();
</script>

<!-- One collapsible-section header: a SectionLabel whose full-width
     toggle button owns the aria wiring and the chevron (#56, the
     FolderSection pattern extracted). The label overlays the button's
     left half — interactive label content (a link) keeps its own
     clicks, plain labels let clicks fall through to the toggle. -->
<SectionLabel>
    <div class="toggle-head">
        <div class="toggle-label">
            {@render label()}
        </div>
        <button
            type="button"
            class="toggle-button"
            aria-expanded={opened}
            aria-controls={id}
            onclick={onToggle}
        >
            {#if meta}
                <span class="toggle-meta">{@render meta()}</span>
            {/if}
            <span class="toggle-chevron" class:closed={!opened} aria-hidden="true">▾</span>
        </button>
    </div>
</SectionLabel>

<style lang="postcss">
    .toggle-head {
        display: grid;
        align-items: center;
        width: 100%;
    }

    /* The label and the toggle share one grid cell: the button keeps
       its full-width touch target for the collapse, the label sits on
       top at the left and keeps its own clicks when interactive. */
    .toggle-head > * {
        grid-area: 1 / 1;
    }

    .toggle-label {
        justify-self: start;
        z-index: 1;

        min-width: 0;
        hyphens: auto;
        overflow-wrap: break-word;

        pointer-events: none;

        & :global(a) {
            pointer-events: auto;
        }
    }

    .toggle-button {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.75rem;

        width: 100%;
        padding: 0;
        border: 0;

        background: transparent;
        color: inherit;
        font: inherit;
        text-align: left;

        cursor: pointer;

        &:hover .toggle-meta {
            color: var(--text);
        }

        &:hover .toggle-chevron {
            color: var(--primary);
        }
    }

    .toggle-meta {
        flex: 0 0 auto;

        color: var(--text-muted);
    }

    .toggle-chevron {
        flex: 0 0 auto;

        color: var(--text-muted);
        font-size: var(--fs-2);

        transition:
            transform var(--transition-fast),
            color var(--transition-fast);

        &.closed {
            transform: rotate(-90deg);
        }
    }
</style>
