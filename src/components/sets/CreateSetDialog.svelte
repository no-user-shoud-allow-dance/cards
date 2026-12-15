<script lang="ts">
    import Dialog from "#components/shared/ui/Dialog.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import SetDeckPicker from "#components/sets/SetDeckPicker.svelte";
    import { createSetDialog } from "#components/model/createSet.svelte";
    import { sets } from "#components/model/sets.svelte";
    import type { DeckType } from "#lib/core/deck/document";
    import { toastStore } from "#lib/state/toasts.svelte";
    import { isNscError } from "#lib/core/errors";
    import { UI } from "#messages/locale.svelte";

    // The create-set dialog (#63's D5) — the »Sets« section's former
    // inline form moved in: one component mounted once on the home
    // page, driven by the createSetDialog open-state (the #62
    // form-dialog pattern). The two entrances open it empty (button)
    // or with the deck drop's pair prechecked.
    let name = $state("");
    let selected = $state<string[]>([]);
    let nameInput = $state<HTMLInputElement | null>(null);

    const request = $derived(createSetDialog.request);

    // A fresh form per open (each open builds a new request): the
    // prechecked pair becomes the selection and the name field takes
    // focus — the drop entrance opens it ready to name the set (D5).
    $effect(() => {
        if (!request) return;
        name = "";
        selected = request.prechecked;
        // The Dialog's focus trap lands on the panel within the same
        // flush; focus the name field just after it.
        queueMicrotask(() => nameInput?.focus());
    });

    // The type lock engages on the first pick: the picker then
    // disables every deck of another type.
    const lockedType = $derived.by((): DeckType | null => {
        if (selected.length === 0) return null;
        return sets.pickerRows.find((row) => row.slug === selected[0])?.deckType ?? null;
    });

    function toggleDeck(slug: string): void {
        selected = selected.includes(slug)
            ? selected.filter((s) => s !== slug)
            : [...selected, slug];
    }

    async function submitCreate(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        try {
            const record = await sets.create(name, selected);
            // Unknown deck or a type mix — the picker prevents both, so
            // this is the defensive branch.
            if (!record) {
                toastStore.error(UI.setCreateTypeHint);
                return;
            }
        } catch (error) {
            // e.g. TITLE_EMPTY / TITLE_TOO_LONG from the name parse.
            if (isNscError(error)) toastStore.errorCode(error.code);
            return;
        }
        createSetDialog.close();
    }

    function closeDialog(): void {
        createSetDialog.close();
    }
</script>

<!-- One persistent mount (the #62 pattern): the Dialog's own open
     flag carries the show/hide transitions; the request drives it. -->
<Dialog title={UI.newSet} open={request !== null} onclose={closeDialog}>
    <form class="create-form" onsubmit={submitCreate}>
        <input
            class="create-input"
            type="text"
            bind:this={nameInput}
            bind:value={name}
            aria-label={UI.setNameLabel}
            placeholder={UI.setNameLabel}
        />
        <div class="create-picker">
            <SetDeckPicker
                rows={sets.pickerRows}
                checked={selected}
                {lockedType}
                onToggle={toggleDeck}
            />
        </div>
        <div class="create-actions">
            <Button
                variant="primary"
                type="submit"
                disabled={!name.trim() || selected.length === 0}
            >
                {UI.setCreateAction}
            </Button>
            <Button onclick={closeDialog}>{UI.cancel}</Button>
        </div>
    </form>
</Dialog>

<style lang="postcss">
    .create-form {
        display: flex;
        flex-direction: column;
        gap: 0.8rem;
    }

    .create-input {
        font: inherit;
        font-size: var(--fs-5);

        padding: 0.6rem 0.65rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text);

        &:focus {
            border-color: var(--primary);
            outline: 2px solid var(--focus-ring);
        }
    }

    .create-picker {
        max-height: 18rem;
        overflow-y: auto;
    }

    .create-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
    }
</style>
