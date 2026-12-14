<script lang="ts">
    import type { DeckType } from "#lib/core/deck/document";
    import CheckBox from "#components/shared/ui/CheckBox.svelte";
    import Chip from "#components/shared/ui/Chip.svelte";
    import LanguageIcon from "#components/icons/LanguageIcon.svelte";
    import WarningIcon from "#components/icons/WarningIcon.svelte";
    import type { SetPickerRow } from "#components/model/sets.svelte";
    import { groupRowsByFolder } from "#components/model/setView";
    import { UI } from "#messages/locale.svelte";

    let {
        rows,
        checked,
        lockedType = null,
        onToggle,
    }: {
        /** Pickable decks with their compiled stats (facade `pickerRows`). */
        rows: SetPickerRow[];
        /** The member/selected slugs — checked rows. */
        checked: string[];
        /** The engaged type lock: decks of another type render disabled. */
        lockedType?: DeckType | null;
        onToggle: (slug: string) => void;
    } = $props();

    // Grouping is pure presentation: the flat rows stay the facade
    // contract, both surfaces get the folder headings for free (#49).
    const groups = $derived(groupRowsByFolder(rows));

    const lockedOut = (row: SetPickerRow): boolean =>
        lockedType !== null && row.deckType !== lockedType;
</script>

<ul class="picker-list">
    {#each groups as group (group.folder)}
        <li class="picker-group" role="presentation">
            <p class="group-label">{group.folder}</p>
            <ul class="group-list">
                {#each group.rows as row (row.slug)}
                    {@const disabled = lockedOut(row)}
                    <li class="picker-row" class:disabled>
                        <div class="picker-check">
                            <CheckBox
                                label={row.name}
                                checked={checked.includes(row.slug)}
                                {disabled}
                                onchange={() => onToggle(row.slug)}
                            />
                        </div>
                        <div class="picker-meta">
                            <LanguageIcon type={row.deckType} />
                            {UI.deckTypeLabel(row.deckType)}
                            {UI.countCards(row.count)}
                            {#if row.learnedCount > 0}
                                {UI.learnedOf(row.learnedCount, row.count)}
                            {/if}
                            {#if row.hasErrors}
                                <Chip tone="warning" size="sm">
                                    <WarningIcon size={14} />
                                </Chip>
                            {/if}
                        </div>
                        {#if disabled}
                            <p class="picker-hint">{UI.setCreateTypeHint}</p>
                        {/if}
                    </li>
                {/each}
            </ul>
        </li>
    {/each}
</ul>

<style lang="postcss">
    .picker-list {
        display: flex;
        flex-direction: column;
        gap: 0.8rem;

        margin: 0;
        padding: 0;
        list-style: none;
    }

    .picker-group {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
    }

    /* Non-interactive muted heading above its row list (D4) — folder
       names are data, not localized strings. */
    .group-label {
        margin: 0;
        padding: 0 0.7rem;

        color: var(--text-muted);
        font: var(--font-label);
        font-size: var(--fs-2);
        letter-spacing: 0.08em;
        line-height: 1.4;
        text-transform: uppercase;
    }

    .group-list {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;

        margin: 0;
        padding: 0;
        list-style: none;
    }

    .picker-row {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;

        padding: 0.55rem 0.7rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);

        &.disabled {
            background: var(--surface-soft);
        }

        /* The checkbox label carries the row's name; the meta line below
           is non-interactive. */
        & .picker-check :global(.label) {
            font: var(--font-display);
            font-size: 1.02rem;
            line-height: 1.35;
            overflow-wrap: anywhere;
        }
    }

    .picker-meta {
        display: inline-flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.4rem;

        padding-left: 2rem;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;

        & :global(.lang-icon) {
            width: 1.1rem;
            height: 1.1rem;
        }
    }

    .picker-hint {
        margin: 0;
        padding-left: 2rem;

        color: var(--warning-text);
        font-size: var(--fs-2);
        font-weight: 500;
    }
</style>
