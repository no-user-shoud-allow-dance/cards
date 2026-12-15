<script lang="ts">
    import { applyRenamePattern, Button, Dialog, type DeckInfo } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { core, messages } from "#lib";

    /**
     * The pattern-rename dialog of /manage (#61 D4): prefix, suffix and
     * find/replace over every selected deck name, with a live preview
     * of the affected names. An invalid result (empty or over-long
     * after `parseDeckTitle`) is marked with its error sentence and
     * blocks the apply — nothing half-applies (#53's blocking model).
     */

    interface Props {
        /** Whether the dialog is shown (bindable; Dialog closes itself on Escape/backdrop). */
        open: boolean;
        /** The selection's rows — the preview applies the live pattern to their names. */
        rows: DeckInfo[];
        /** Applies the computed names; fires only with every result valid. */
        onapply: (names: Record<string, string>) => void;
        /** Disables the inputs and the apply while the call site persists. */
        busy?: boolean;
    }

    let { open = $bindable(false), rows, onapply, busy = false }: Props = $props();

    // The live pattern — empty fields never contribute.
    let pattern = $state({ prefix: "", suffix: "", find: "", replace: "" });

    // A closed dialog starts from an empty pattern on the next open
    // (the FolderPickerDialog reset pattern).
    $effect(() => {
        if (open) return;
        pattern = { prefix: "", suffix: "", find: "", replace: "" };
    });

    // The four pattern fields, locale-reactive (the inline-form family).
    const fields = $derived([
        { key: "prefix", label: UI.managePatternPrefix },
        { key: "suffix", label: UI.managePatternSuffix },
        { key: "find", label: UI.managePatternFind },
        { key: "replace", label: UI.managePatternReplace },
    ] as const);

    /** One preview row: the resulting name or its mapped error. */
    interface PreviewRow {
        slug: string;
        from: string;
        to: string | null;
        /** Mapped title error sentence; null while the result is valid. */
        error: string | null;
    }

    // Live per-row validation (the /rename rowState pattern): the
    // pattern semantics decide, the error code maps to its sentence.
    function previewOf(row: DeckInfo): PreviewRow {
        try {
            const to = applyRenamePattern(row.name, pattern);
            return { slug: row.slug, from: row.name, to, error: null };
        } catch (error) {
            if (!core.isNscError(error)) throw error;
            return {
                slug: row.slug,
                from: row.name,
                to: null,
                error: messages.errorMessage(error.code),
            };
        }
    }

    // The preview lists exactly the affected decks: names that change
    // or break under the pattern — unchanged names stay out.
    const affected = $derived(
        rows
            .map(previewOf)
            .filter((preview) => preview.error !== null || preview.to !== preview.from)
    );
    const applyBlocked = $derived(
        affected.length === 0 || affected.some((preview) => preview.error !== null)
    );

    function apply(): void {
        if (applyBlocked) return;
        const names: Record<string, string> = {};
        for (const preview of affected) {
            if (preview.to !== null) names[preview.slug] = preview.to;
        }
        onapply(names);
    }
</script>

<Dialog bind:open title={UI.manageRenamePattern}>
    <div class="pattern-form">
        {#each fields as field (field.key)}
            <label class="field">
                <span class="field-label">{field.label}</span>
                <input
                    class="pattern-input"
                    type="text"
                    bind:value={pattern[field.key]}
                    disabled={busy}
                />
            </label>
        {/each}
    </div>

    {#if affected.length > 0}
        <h3 class="preview-heading">{UI.editorPreviewLabel}</h3>
        <ul class="preview-list" role="list">
            {#each affected as preview (preview.slug)}
                <li class="preview-row" class:invalid={preview.error !== null}>
                    <span class="from">{preview.from}</span>
                    {#if preview.error}
                        <span class="row-error" role="alert">{preview.error}</span>
                    {:else}
                        <span class="to">{preview.to}</span>
                    {/if}
                </li>
            {/each}
        </ul>
    {/if}

    {#snippet footer()}
        <Button variant="primary" onclick={apply} disabled={applyBlocked} {busy}>
            {UI.rename}
        </Button>
        <Button onclick={() => (open = false)} disabled={busy}>{UI.cancel}</Button>
    {/snippet}
</Dialog>

<style lang="postcss">
    /* The inline-form family (DeckManager's rename form): labelled
       inputs in one wrapping row, the shared input styling. */
    .pattern-form {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr));
        gap: 0.7rem;
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
        min-width: 0;
    }

    .field-label {
        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 500;
    }

    .pattern-input {
        padding: 0.5rem 0.65rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text);

        font: inherit;
        font-size: var(--fs-4);

        transition: border-color var(--transition-fast);

        &:hover {
            border-color: var(--border-strong);
        }

        &:focus {
            border-color: var(--primary);
            outline: none;
            box-shadow: 0 0 0 3px var(--focus-ring);
        }

        &:disabled {
            opacity: 0.6;
        }
    }

    .preview-heading {
        margin: 1.1rem 0 0.4rem;

        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
    }

    .preview-list {
        display: flex;
        flex-direction: column;

        margin: 0;
        padding: 0;
        list-style: none;
    }

    /* One preview row: the current name next to its result — invalid
       results carry their error sentence instead (the /rename row
       error styling). */
    .preview-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        align-items: baseline;
        column-gap: 0.8rem;

        padding: 0.35rem 0;

        border-top: 1px solid var(--border);

        font-size: var(--fs-4);

        &.invalid {
            grid-template-columns: 1fr;
        }
    }

    .from {
        color: var(--text-muted);
        overflow-wrap: anywhere;
    }

    .to {
        font-weight: 600;
        overflow-wrap: anywhere;
    }

    .row-error {
        color: var(--danger-text);
        font-size: var(--fs-3);
    }
</style>
