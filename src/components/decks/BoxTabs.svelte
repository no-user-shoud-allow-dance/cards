<script module lang="ts">
    // BoxGroup moved to display.ts (both pages derive their groups through
    // boxGroupsOf); re-exported so the component's public shape is unchanged.
    // svelte-eslint-parser rewrites every export-from inside a script block
    // into an import reassignment, tripping no-import-assign on what is a
    // purely type-level re-export (erased before Svelte ever compiles).
    // eslint-disable-next-line no-import-assign
    export type { BoxGroup } from "#components/model/display";
</script>

<script lang="ts">
    import { BOX_COUNT } from "#lib/core/learning/leitner";
    import MoonIcon from "#components/icons/MoonIcon.svelte";
    import type { BoxGroup } from "#components/model/display";

    let {
        groups,
        activeBox = $bindable(1),
        panelId = "box-panel",
    }: {
        groups: BoxGroup[];
        activeBox?: number;
        /** id of the tabpanel this tablist controls (deck page). */
        panelId?: string;
    } = $props();

    // The tab pattern (roving tabindex): the selected tab is the tab stop,
    // arrow keys move along the tabs. Tab ids link to the panel via
    // aria-controls; the panel links back via aria-labelledby.
    const tabId = (box: number): string => `${panelId}-tab-${box}`;

    // The moon compartment is a display, not a tab: it never selects
    // anything, so it lives outside the tablist.
    const moonGroup = $derived(groups.find((g) => g.moon === true) ?? null);
    const tabGroups = $derived(groups.filter((g) => g.moon !== true));

    function focusTab(box: number): void {
        document.getElementById(tabId(box))?.focus();
    }

    function handleTabKeydown(event: KeyboardEvent, box: number): void {
        const boxes = tabGroups.map((g) => g.box);
        const index = boxes.indexOf(box);
        let next: number | undefined;
        if (event.key === "ArrowRight") next = boxes[(index + 1) % boxes.length];
        else if (event.key === "ArrowLeft") next = boxes[(index - 1 + boxes.length) % boxes.length];
        else if (event.key === "Home") next = boxes[0];
        else if (event.key === "End") next = boxes[boxes.length - 1];
        if (next === undefined) return;
        event.preventDefault();
        activeBox = next;
        focusTab(next);
    }
</script>

<div class="box-tabs-strip">
    <div class="box-tabs" role="tablist">
        {#each tabGroups as group (group.box)}
            <button
                id={tabId(group.box)}
                class="box-tab box-{group.box}"
                class:active={activeBox === group.box}
                class:learned={BOX_COUNT === group.box}
                role="tab"
                aria-label={group.label}
                aria-selected={activeBox === group.box}
                aria-controls={panelId}
                tabindex={activeBox === group.box ? 0 : -1}
                onclick={() => (activeBox = group.box)}
                onkeydown={(event) => handleTabKeydown(event, group.box)}
            >
                <span class="box-label">{group.label}</span>
                <span class="box-count">{group.cards.length}</span>
            </button>
        {/each}
    </div>

    {#if moonGroup}
        <!-- Moon compartment: a display outside the tablist — it shows the
             count of mooned cards but selects nothing. The label is
             visually hidden text, so every screen reader reads it. -->
        <div class="box-tab moon">
            <MoonIcon size={13} />
            <span class="vh">{moonGroup.label}: </span>
            <span class="box-count">{moonGroup.cards.length}</span>
        </div>
    {/if}
</div>

<style lang="postcss">
    /* H13: the tab row is the open card box — one container, compartments
       divided by hairlines instead of separate pills. The strip carries
       the box look and holds the tablist plus the moon display chip. */
    .box-tabs-strip {
        display: flex;
        gap: 0;

        margin-bottom: 1rem;
        padding: 0.3rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-lg);

        background: var(--surface-soft);
    }

    .box-tabs {
        display: flex;
        gap: 0;

        flex: 1 1 auto;
        min-width: 0;
    }

    /* Visually hidden text (the moon chip's accessible label). */
    .vh {
        position: absolute;

        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;

        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;

        border: 0;
    }

    .box-tab {
        position: relative;

        display: inline-flex;
        flex: 1 1 0;
        align-items: center;
        justify-content: center;
        gap: 0.5rem;

        min-width: 0;
        min-height: 2.65rem;
        padding: 0.5rem 0.8rem;

        border: 0;
        border-left: 1px solid var(--border);
        border-radius: 0;

        background: transparent;
        color: var(--text-muted);

        font-size: var(--fs-3);
        font-weight: 600;
        white-space: nowrap;

        transition:
            background var(--transition-fast),
            color var(--transition-fast);

        &:focus-visible {
            outline: 2px solid var(--focus-ring);
            outline-offset: -2px;
        }

        &:first-child {
            border-left: 0;
        }

        &:not(.active):hover {
            background: var(--surface-hover);
            color: var(--text);
        }

        &.active::before {
            content: "";
            position: absolute;
            left: 0.3rem;
            top: 22%;
            bottom: 22%;
            width: 3px;

            border-radius: var(--radius-pill);
            background: var(--tab-color, var(--primary));
        }

        &.moon:hover {
            background: transparent;
            color: var(--stone-text);
        }

        &.moon .box-count {
            background: var(--stone-border);
            color: var(--stone-text);
        }

        &.active .box-count {
            background: var(--tab-color-soft, var(--surface-soft));
            color: var(--tab-color, inherit);
        }

        &.box-1.active .box-count {
            --tab-color-soft: var(--box-1-soft);
        }
        &.box-2.active .box-count {
            --tab-color-soft: var(--box-2-soft);
        }
        &.box-3.active .box-count {
            --tab-color-soft: var(--box-3-soft);
        }
        &.box-4.active .box-count {
            --tab-color-soft: var(--box-4-soft);
        }
        &.box-5.active .box-count {
            --tab-color-soft: var(--box-5-soft);
        }
        &.box-6.active .box-count {
            --tab-color-soft: var(--box-6-soft);
        }
    }

    /* Per-box tick color (H1 tokens). */
    .box-tab.box-1 {
        --tab-color: var(--box-1);
    }
    .box-tab.box-2 {
        --tab-color: var(--box-2);
    }
    .box-tab.box-3 {
        --tab-color: var(--box-3);
    }
    .box-tab.box-4 {
        --tab-color: var(--box-4);
    }
    .box-tab.box-5 {
        --tab-color: var(--box-5);
    }
    .box-tab.box-6 {
        --tab-color: var(--box-6);
    }

    /* The active compartment is raised out of the box and carries its
       box color as a tick on the left edge. */
    .box-tab.active {
        border-left-color: transparent;
        border-radius: var(--radius-md);

        background: var(--surface);
        box-shadow: var(--shadow-sm);
        color: var(--tab-color, var(--text));
    }

    /* The moon compartment: stone tones, moon icon, narrower. */
    .box-tab.moon {
        flex: 0 0 auto;
        padding-inline: 0.55rem;
        cursor: default;
        color: var(--stone-text);
    }

    .box-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;

        min-width: 1.35rem;
        height: 1.35rem;
        padding: 0 0.35rem;

        border-radius: var(--radius-sm);
        background: var(--surface);
        color: var(--text-muted);

        font-size: var(--fs-2);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
    }

    @media (max-width: 540px) {
        .box-tabs-strip {
            margin-inline: -0.1rem;
        }

        .box-tab {
            min-height: 2.5rem;
            padding-inline: 0.4rem;
            font-size: var(--fs-2);
        }
    }
</style>
