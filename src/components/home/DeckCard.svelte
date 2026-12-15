<script lang="ts">
    import { resolve } from "$app/paths";
    import Card from "#components/shared/ui/Card.svelte";
    import Chip from "#components/shared/ui/Chip.svelte";
    import LanguageIcon from "#components/icons/LanguageIcon.svelte";
    import PinIcon from "#components/icons/PinIcon.svelte";
    import EyeOffIcon from "#components/icons/EyeOffIcon.svelte";
    import { DECK_DRAG_MIME, carriesDeckDrag, draggedSlugOf } from "#components/model/homeDnd";
    import type { DeckInfo } from "#components/model/folderMembers";
    import { UI } from "#messages/locale.svelte";

    let {
        deck,
        onTogglePin,
        onDeckDrop,
    }: {
        /** The row this card renders — the shared deck grid's shape. */
        deck: DeckInfo;
        onTogglePin?: () => void;
        /**
         * Receives another deck dropped onto this card (the dragged
         * slug) — the caller opens the create-set dialog with the pair.
         */
        onDeckDrop?: (source: string) => void;
    } = $props();

    // D3: only simple-folder decks drag and receive — drafts (the save
    // flow owns their folder) and archived decks (a move would land
    // them invisible) keep their buttons as the correct paths.
    const canDrag = $derived(!deck.draft && !deck.archived);
    const canReceive = $derived(canDrag && onDeckDrop !== undefined);

    let dropping = $state(false);

    function handleDragStart(event: DragEvent): void {
        event.dataTransfer?.setData(DECK_DRAG_MIME, deck.slug);
        if (!event.dataTransfer) return;
        event.dataTransfer.effectAllowed = "move";
        // The card's stretched link is the UA's drag source (links
        // drag by default) and would ghost as an empty overlay — the
        // card itself is the drag image (still the native mechanism).
        event.dataTransfer.setDragImage(event.currentTarget as HTMLElement, 24, 24);
    }

    // The card is the finer target than its folder section: it stops
    // the drop from bubbling, so a deck-on-deck drop opens the set
    // dialog instead of also moving the deck (D2b beats D2a).
    function handleDragOver(event: DragEvent): void {
        if (!canReceive) return;
        // Protected mode: dragover sees the token's types, not its data.
        if (!carriesDeckDrag(event.dataTransfer?.types ?? [])) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        dropping = true;
    }

    function handleDragLeave(event: DragEvent): void {
        // Transitions between the card's children fire dragleave on
        // the card, too; only leaving the card clears the highlight.
        const card = event.currentTarget as HTMLElement | null;
        if (card?.contains(event.relatedTarget as Node | null)) return;
        dropping = false;
    }

    function handleDrop(event: DragEvent): void {
        dropping = false;
        const source = draggedSlugOf(event.dataTransfer);
        if (!source) return;
        event.preventDefault();
        event.stopPropagation();
        onDeckDrop?.(source);
    }
</script>

<Card
    href={resolve(deck.draft ? "/(deck)/draft/[slug]" : "/(deck)/deck/[slug]", {
        slug: deck.slug,
    })}
    linkLabel={deck.name}
    hover
    padding="md"
    class={dropping ? "deck-card drop-target" : "deck-card"}
    draggable={canDrag}
    ondragstart={canDrag ? handleDragStart : undefined}
    ondragover={canReceive ? handleDragOver : undefined}
    ondragleave={canReceive ? handleDragLeave : undefined}
    ondrop={canReceive ? handleDrop : undefined}
>
    <div class="deck-body">
        <span class="deck-name">{deck.name}</span>
        <span class="deck-meta">
            <LanguageIcon type={deck.deckType} />
            {UI.deckTypeLabel(deck.deckType)}
            {#if deck.excluded}
                <Chip tone="moon" size="sm">
                    <EyeOffIcon filled={true} size={15} />
                </Chip>
            {/if}
        </span>
        <span class="deck-count" class:empty={deck.count === 0}>
            {UI.countCards(deck.count)}
        </span>
        {#if !deck.draft && !deck.archived && onTogglePin}
            <button
                type="button"
                class="pin-button"
                class:pinned={deck.pinned}
                title={deck.pinned ? UI.unpin : UI.pin}
                aria-label="{deck.pinned ? UI.unpin : UI.pin}: {deck.name}"
                aria-pressed={deck.pinned}
                onclick={onTogglePin}
            >
                <PinIcon filled={deck.pinned} />
            </button>
        {/if}
    </div>
</Card>

<style lang="postcss">
    /* Card provides border, radius, bg, shadow, hover, padding. Snippet
       content is scoped to this component; the :globals are anchored
       under this component's own .deck-* classes. */

    /* Grid layout on the ContinueCard example (minus the box strip): the
       title spans the full first row, the language icon + type label
       line sits below it, and the 1fr bottom row pairs the card count
       (left) with the pin button (right) on the card floor. */
    .deck-body {
        display: grid;
        grid-template-columns: 1fr auto;
        grid-template-areas:
            "name name"
            "meta meta"
            "count pin";
        grid-template-rows: auto auto 1fr;
        align-items: center;

        column-gap: 0.6rem;
        row-gap: 0.3rem;
    }

    /* H7: deck names take the serif — the folder list reads like a
       study book's table of contents. `hyphens: auto` wraps with real
       language hyphenation (browser dictionaries follow the <html lang>
       set by the locale); break-word only catches single tokens too
       long for any dictionary. */
    .deck-name {
        grid-area: name;
        hyphens: auto;
        overflow-wrap: break-word;
        font: var(--font-display);
        font-size: 1.08rem;
        line-height: 1.4;
    }

    .deck-meta {
        grid-area: meta;
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;

        & :global(.lang-icon) {
            width: 1.15rem;
            height: 1.15rem;
        }
    }

    .deck-count {
        grid-area: count;
        align-self: end;

        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 600;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    /* A deck without cards is invalid editor state — mark it like a
       spelling error. Mirrors DeckMeta's .meta-item dd.empty. */
    .deck-count.empty {
        color: var(--danger);
        text-decoration: underline wavy;
        text-decoration-color: var(--danger);
        text-decoration-thickness: 1px;
        text-underline-offset: 3px;
    }

    /* The deck-on-deck drop state (D2b): the same dashed-primary
       outline that marks a folder section — the pair target is the
       finer zone inside the territory. The classes land on the Card
       root (a child component), so :global; outline, not border: the
       highlight neither fights Card's own hover cascade nor shifts
       the grid's layout. */
    :global(.card.deck-card.drop-target) {
        outline: 2px dashed var(--primary);
        outline-offset: 2px;
    }

    /* Bottom-right corner: the pin action rides the card floor next to
       the count, aligned to the same base line. Stays above the card's
       stretched link (position + z-index), so it keeps its own clicks. */
    .pin-button {
        position: relative;
        z-index: 1;

        grid-area: pin;
        align-self: end;
        justify-self: end;

        display: grid;
        place-items: center;

        width: 1.9rem;
        height: 1.9rem;
        padding: 0;
        margin-bottom: -0.25rem;

        border: 1px solid transparent;
        border-radius: var(--radius-md);

        background: transparent;
        color: var(--text-muted);

        cursor: pointer;

        transition:
            color var(--transition-fast),
            background-color var(--transition-fast),
            transform var(--transition-spring);

        &:hover {
            color: var(--primary);
            background: var(--surface-hover);
        }

        &:active {
            transform: scale(1.18);
        }

        &.pinned {
            color: var(--primary);
        }
    }
</style>
