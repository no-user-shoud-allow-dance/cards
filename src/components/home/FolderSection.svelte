<script lang="ts">
    import { fade } from "svelte/transition";
    import SectionToggle from "#components/shared/ui/SectionToggle.svelte";
    import DeckGrid from "#components/home/DeckGrid.svelte";
    import type { DeckInfo } from "#components/model/folderMembers";
    import { carriesDeckDrag, draggedSlugOf, isSameFolderDrop } from "#components/model/homeDnd";
    import { UI } from "#messages/locale.svelte";

    let {
        folder,
        href,
        decks,
        onTogglePin,
        opened = false,
        onToggle,
        onDropDeck,
        onDeckDrop,
    }: {
        folder: string;
        /**
         * The section title's link target, already resolve()d by the
         * caller: folder sections pass `/folder/[name]`, the special
         * sections their `/sfolder/[key]` page (#60). Sections without
         * a page render a plain non-link title.
         */
        href?: string;
        decks: DeckInfo[];
        onTogglePin: (slug: string) => void;
        /** Expansion state — persisted by the caller (kk-folders). */
        opened?: boolean;
        onToggle: () => void;
        /**
         * Receives a deck dropped onto the section (the dragged slug)
         * — the caller moves it into this folder (D2a). Presence turns
         * the whole section, the collapsed header included, into the
         * folder's drop territory; the special sections pass nothing
         * (D3).
         */
        onDropDeck?: (slug: string) => void;
        /**
         * Passed through to the grid: deck-on-deck drops open the
         * create-set dialog with the pair (D2b) — the card stops the
         * drop before it can bubble back here.
         */
        onDeckDrop?: (source: string, target: string) => void;
    } = $props();

    let dropping = $state(false);

    function handleDragOver(event: DragEvent): void {
        // Protected mode: dragover sees the token's types, never its
        // data — the payload only becomes readable on drop.
        if (!carriesDeckDrag(event.dataTransfer?.types ?? [])) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        dropping = true;
    }

    function handleDragLeave(event: DragEvent): void {
        // Transitions between the section's children fire dragleave on
        // the section, too; only leaving the section clears the state.
        const section = event.currentTarget as HTMLElement | null;
        if (section?.contains(event.relatedTarget as Node | null)) return;
        dropping = false;
    }

    function handleDrop(event: DragEvent): void {
        dropping = false;
        const slug = draggedSlugOf(event.dataTransfer);
        if (!slug) return;
        event.preventDefault();
        // D6: a deck dropped onto its own section is one of the member
        // rows — a no-op, no write, no toast, no auto-expand.
        if (isSameFolderDrop(slug, decks)) return;
        onDropDeck?.(slug);
    }
</script>

<section
    class="folder"
    class:drop-target={dropping}
    aria-label={dropping ? UI.dropMoveHint : undefined}
    ondragover={onDropDeck ? handleDragOver : undefined}
    ondragleave={onDropDeck ? handleDragLeave : undefined}
    ondrop={onDropDeck ? handleDrop : undefined}
>
    <!-- The shared collapsible header (#56): the section title doubles
         as the link to its page when the caller passes one (#47's D3;
         the special sections target /sfolder/* since #60) — the label
         snippet keeps its own clicks above the full-width toggle. -->
    <SectionToggle {opened} {onToggle} id="folder-{folder}">
        {#snippet label()}
            {#if href}
                <!-- Callers pass an already resolve()d route; resolving again would fail at runtime. -->
                <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
                <a class="folder-title" {href} aria-label={UI.openFolderPage(folder)}>
                    {folder}
                </a>
            {:else}
                <span class="folder-title">{folder}</span>
            {/if}
        {/snippet}
        {#snippet meta()}
            · {UI.deckCountLabel(decks.length)}
        {/snippet}
    </SectionToggle>
    {#if opened}
        <div
            class="folder-body"
            id="folder-{folder}"
            in:fade={{ duration: 150 }}
            out:fade={{ duration: 150 }}
        >
            <DeckGrid {decks} {onTogglePin} {onDeckDrop} />
        </div>
    {/if}
</section>

<style lang="postcss">
    .folder {
        margin-top: 1.75rem;
    }

    .folder-title {
        color: inherit;
        text-decoration: none;

        &:hover {
            color: var(--primary);
        }
    }

    /* The drop territory's live state (D2a): the section is the
       folder, header included — a dashed primary outline marks it
       while a deck hovers, collapsed sections just show more padding
       between outline and header. Outline, not border: the highlight
       never shifts the section's layout. */
    .folder.drop-target {
        border-radius: var(--radius-lg);
        outline: 2px dashed var(--primary);
        outline-offset: 6px;
        background: var(--primary-soft);
    }
</style>
