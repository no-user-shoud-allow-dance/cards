<script lang="ts">
    import { untrack } from "svelte";
    import { parseCardLine } from "#lib/core/deck/parse";
    import { dialogStore } from "#lib/state/dialog.svelte";
    import { toastStore } from "#lib/state/toasts.svelte";
    import { errorMessage, UI } from "#messages/locale.svelte";
    import { cardEditStore } from "#components/model/cardEdit.svelte";
    import { decks } from "#components/model/decks.svelte";
    import { cardToFlashCard } from "#components/model/deckView";
    import Button from "#components/shared/ui/Button.svelte";
    import Dialog from "#components/shared/ui/Dialog.svelte";
    import TextInput from "#components/shared/ui/TextInput.svelte";
    import CardList from "#components/decks/CardList.svelte";

    /**
     * The quick card edit (#62): one app-wide instance (mounted in the
     * root layout next to DialogHost), driven by the cardEditStore's
     * open state — every moon-marked surface opens this same dialog.
     * The input holds the card's raw line (pre-filled via
     * `decks.cardLine`), parsed live on input: a valid line renders
     * the compiled card through the card-row language, an invalid one
     * the mapped error sentence with save disabled. Save writes the
     * one card through `decks.updateCard` (the moon's seam); the
     * card's content hash changes with the content, so its progress
     * starts fresh (the full editor's semantics).
     */

    const target = $derived(cardEditStore.target);
    const deck = $derived(target ? decks.load(target.slug) : null);

    let line = $state("");
    let saveError = $state<string | null>(null);
    let busy = $state(false);

    // The input initializes from the stored card's canonical line at
    // every open; the read is untracked so a deck write mid-edit (a
    // save elsewhere) cannot clobber the user's typing — only a new
    // target re-initializes.
    $effect(() => {
        if (!target) return;
        line = untrack(() => decks.cardLine(target.slug, target.index)) ?? "";
        saveError = null;
    });

    // One modal at a time (#62 D6): a confirm dialog opened later wins
    // the modal slot — the card dialog closes instead of stacking.
    $effect(() => {
        if (dialogStore.dialog) cardEditStore.close();
    });

    const parsed = $derived(parseCardLine(line));
    const parsedCard = $derived(parsed.card ?? null);

    // The mapped error of the live parse; after a failed save the
    // facade's sentence (defense — the live parse gates save already).
    const errorText = $derived(
        parsed.errors?.[0] ? errorMessage(parsed.errors[0].code) : saveError
    );

    // The preview speaks the card-row language with the deck's compiled
    // pure mode and direction — the same row the hosting surface shows.
    const previewCards = $derived.by(() => {
        if (!parsedCard || !deck) return [];
        return [
            cardToFlashCard(parsedCard, null, deck.slug, deck.pureModeEnabled, deck.reverseEnabled),
        ];
    });

    function close(): void {
        cardEditStore.close();
    }

    async function save(): Promise<void> {
        if (!target || !parsedCard || busy) return;
        busy = true;
        try {
            const errors = await decks.updateCard(target.slug, target.index, line);
            if (errors.length > 0) {
                saveError = errors[0] ?? null;
                return;
            }
            cardEditStore.close();
        } catch {
            toastStore.error(UI.saveFailed);
        } finally {
            busy = false;
        }
    }
</script>

{#if target}
    <Dialog title={UI.editCardTitle} open={true} onclose={close}>
        <TextInput
            label={UI.editCardLineLabel}
            bind:value={line}
            oninput={() => (saveError = null)}
        />
        {#if errorText}
            <p class="error" role="alert">{errorText}</p>
        {/if}
        <p class="preview-label">{UI.editorPreviewLabel}</p>
        {#if previewCards.length > 0}
            <CardList class="preview" cards={previewCards} deckType={deck?.deckType ?? "english"} />
        {/if}

        {#snippet footer()}
            <Button variant="secondary" onclick={close}>{UI.cancel}</Button>
            <Button variant="primary" disabled={!parsedCard} {busy} onclick={save}>
                {UI.saveAction}
            </Button>
        {/snippet}
    </Dialog>
{/if}

<style lang="postcss">
    .error {
        margin: 0.6rem 0 0;
        color: var(--danger-text);
        font-size: var(--fs-4);
    }

    .preview-label {
        margin: 0.9rem 0 0;
        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 600;
    }

    /* CardList ships 1rem vertical margins; inside the dialog body the
       label already carries the gap — only a small top margin remains. */
    :global(.preview) {
        margin: 0.4rem 0 0;
    }
</style>
