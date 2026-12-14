<script lang="ts">
    import { resolve } from "$app/paths";
    import { fade } from "svelte/transition";
    import SectionLabel from "#components/shared/ui/SectionLabel.svelte";
    import DeckGrid from "#components/home/DeckGrid.svelte";
    import type { DeckInfo } from "#components/model/folderMembers";
    import { UI } from "#messages/locale.svelte";

    let {
        folder,
        decks,
        onTogglePin,
        opened = false,
        onToggle,
    }: {
        folder: string;
        decks: DeckInfo[];
        onTogglePin: (slug: string) => void;
        /** Expansion state — persisted by the caller (kk-folders). */
        opened?: boolean;
        onToggle: () => void;
    } = $props();
</script>

<section class="folder">
    <SectionLabel>
        <div class="folder-head">
            <a
                class="folder-title"
                href={resolve("/folder/[name]", { name: encodeURIComponent(folder) })}
                aria-label={UI.openFolderPage(folder)}
            >
                {folder}
            </a>
            <button
                type="button"
                class="folder-toggle"
                aria-expanded={opened}
                aria-controls="folder-{folder}"
                onclick={onToggle}
            >
                <span class="folder-count">· {UI.deckCountLabel(decks.length)}</span>
                <span class="folder-chevron" class:closed={!opened} aria-hidden="true">▾</span>
            </button>
        </div>
    </SectionLabel>
    {#if opened}
        <div
            class="folder-body"
            id="folder-{folder}"
            in:fade={{ duration: 150 }}
            out:fade={{ duration: 150 }}
        >
            <DeckGrid {decks} {onTogglePin} />
        </div>
    {/if}
</section>

<style lang="postcss">
    .folder {
        margin-top: 1.75rem;
    }

    .folder-head {
        display: grid;
        align-items: center;
        width: 100%;
    }

    /* The title link and the toggle share one grid cell: the button
       keeps its full-width touch target for the collapse, the link
       sits on top at the left and keeps its own clicks. */
    .folder-head > * {
        grid-area: 1 / 1;
    }

    .folder-title {
        justify-self: start;
        z-index: 1;

        min-width: 0;
        hyphens: auto;
        overflow-wrap: break-word;

        color: inherit;
        text-decoration: none;

        &:hover {
            color: var(--primary);
        }
    }

    .folder-toggle {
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

        &:hover .folder-count {
            color: var(--text);
        }

        &:hover .folder-chevron {
            color: var(--primary);
        }
    }

    .folder-count {
        flex: 0 0 auto;

        color: var(--text-muted);
    }

    .folder-chevron {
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
