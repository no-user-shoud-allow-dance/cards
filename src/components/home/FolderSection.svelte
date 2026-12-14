<script lang="ts">
    import { fade } from "svelte/transition";
    import SectionToggle from "#components/shared/ui/SectionToggle.svelte";
    import DeckGrid from "#components/home/DeckGrid.svelte";
    import type { DeckInfo } from "#components/model/folderMembers";
    import { UI } from "#messages/locale.svelte";

    let {
        folder,
        href,
        decks,
        onTogglePin,
        opened = false,
        onToggle,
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
    } = $props();
</script>

<section class="folder">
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
            <DeckGrid {decks} {onTogglePin} />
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
</style>
