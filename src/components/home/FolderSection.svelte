<script lang="ts">
    import { resolve } from "$app/paths";
    import { fade } from "svelte/transition";
    import SectionToggle from "#components/shared/ui/SectionToggle.svelte";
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
    <!-- The shared collapsible header (#56): the folder name doubles as
         the link to its page (#47) — the label snippet keeps its own
         clicks above the full-width toggle. -->
    <SectionToggle {opened} {onToggle} id="folder-{folder}">
        {#snippet label()}
            <a
                class="folder-title"
                href={resolve("/folder/[name]", { name: encodeURIComponent(folder) })}
                aria-label={UI.openFolderPage(folder)}
            >
                {folder}
            </a>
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
