<script lang="ts">
    import { resolve } from "$app/paths";
    import {
        Card,
        PageHeader,
        createDraftFromFile,
        startDraft,
        type DraftFileResult,
    } from "#components";
    import { toastStore } from "#lib";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    /** One row of the batch result list: the file and its outcome. */
    interface BatchRow {
        name: string;
        result: DraftFileResult;
    }

    let batchRows = $state<BatchRow[]>([]);
    let batchPending = $state(false);

    // Selecting one file keeps the taught single flow: a draft deck in
    // "Drafts" — the file's own `# Titel` is its name, without one the
    // filename names it — and the editor opens. Selecting several files
    // stays here: every readable file becomes its own draft and the
    // result list reports per file (#54).
    async function onFileChange(event: Event): Promise<void> {
        const input = event.currentTarget as HTMLInputElement;
        const files = [...(input.files ?? [])];
        if (files.length === 1) await singleUpload(files[0]!, input);
        else if (files.length > 1) await batchUpload(files, input);
    }

    /** The single flow: draft + editor redirect (today's behavior). */
    async function singleUpload(file: File, input: HTMLInputElement): Promise<void> {
        try {
            await startDraft(await file.text(), file.name);
        } catch {
            toastStore.error(UI.fileReadFailed);
        } finally {
            // Reset the input so the same file can be selected again.
            input.value = "";
        }
    }

    /**
     * The batch flow: one draft per readable file, in selection order,
     * no redirect. The field is pending while the batch runs; the
     * result list fills per file and the summary counts the created
     * drafts — invalid files speak through their rows.
     */
    async function batchUpload(files: File[], input: HTMLInputElement): Promise<void> {
        batchPending = true;
        batchRows = [];
        const rows: BatchRow[] = [];
        try {
            for (const file of files) {
                rows.push({ name: file.name, result: await createDraftFromFile(file) });
                batchRows = [...rows];
            }
        } catch {
            // Interrupted (e.g. a storage write failed): the rows so far
            // stay; a summary would lie about the interrupted remainder.
            toastStore.error(UI.draftCreateFailed);
            return;
        } finally {
            batchPending = false;
            input.value = "";
        }
        const created = rows.filter((row) => row.result.ok).length;
        if (created > 0) toastStore.success(UI.uploadBatchSummary(created));
        else toastStore.error(UI.draftCreateFailed);
    }
</script>

<svelte:head>
    <title>{UI.titleUpload} – NSC</title>
    <meta name="description" content={UI.uploadSubtitle} />
    <link rel="canonical" href={canonicalUrl("/upload")} />
    <meta property="og:url" content={canonicalUrl("/upload")} />
</svelte:head>

<PageHeader title={UI.titleUpload} subtitle={UI.uploadSubtitle} />

<Card class="upload-card" padding="lg" aria-label={UI.titleUpload}>
    <label class="field-label" for="upload-file">{UI.fileLabel}</label>
    <input
        id="upload-file"
        type="file"
        accept=".md,text/markdown"
        multiple
        onchange={onFileChange}
        disabled={batchPending}
        class="file-input"
    />
    <p class="hint">
        {UI.uploadFormatA}<code># Titel</code>{UI.uploadFormatB}<code>
            Vorderseite - Rückseite
        </code>.
    </p>
    {#if batchRows.length > 0}
        <ul class="batch-list">
            {#each batchRows as row, index (index)}
                <li class="batch-row">
                    <span class="batch-name">{row.name}</span>
                    {#if row.result.ok}
                        <a
                            class="batch-created"
                            href={resolve("/(deck)/edit/[slug]", { slug: row.result.slug })}
                        >
                            {UI.uploadResultCreated}
                        </a>
                    {:else if row.result.reason === "type"}
                        <span class="batch-failed">{UI.uploadResultWrongType}</span>
                    {:else}
                        <span class="batch-failed">{UI.uploadResultInvalid}</span>
                    {/if}
                </li>
            {/each}
        </ul>
    {/if}
</Card>

<style lang="postcss">
    /* The passed class lands on the Card root (a child component). */
    :global(.upload-card) {
        display: flex;
        flex-direction: column;
        gap: 0.9rem;

        margin-bottom: 2rem;
    }

    .field-label {
        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 600;
    }

    /* The native file input keeps its behavior; only its button part is
       styled to match the surrounding fields. */
    .file-input {
        font: inherit;
        padding: 0.35rem 0.65rem;
        border: 1px solid var(--border);
        border-radius: var(--radius-md);
        background: var(--surface);
        color: var(--text);

        &:disabled {
            cursor: wait;
            opacity: 0.6;
        }

        &::file-selector-button,
        &::-webkit-file-upload-button {
            font: inherit;
            font-size: var(--fs-4);
            font-weight: 600;

            margin-right: 0.75rem;
            padding: 0.45rem 0.9rem;

            border: 1px solid var(--border);
            border-radius: var(--radius-md);

            background: var(--surface-soft);
            color: var(--text);

            cursor: pointer;

            transition:
                border-color var(--transition-fast),
                background var(--transition-fast);
        }
    }

    .file-input::file-selector-button:hover,
    .file-input::-webkit-file-upload-button:hover {
        border-color: var(--border-strong);
        background: var(--surface-hover);
    }

    .file-input::file-selector-button:hover,
    .file-input::-webkit-file-upload-button:hover {
        border-color: var(--border-strong);
        background: var(--surface-hover);
    }

    .hint {
        margin: 0;
        color: var(--text-muted);
        font-size: var(--fs-3);
        line-height: 1.6;
    }

    /* Per-file results of a batch: filename left, outcome right; the
       created outcome links straight into the draft's editor. */
    .batch-list {
        margin: 0;
        padding: 0.9rem 0 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 0.45rem;

        border-top: 1px solid var(--border);
    }

    .batch-row {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.75rem;

        font-size: var(--fs-3);
    }

    .batch-name {
        overflow-wrap: anywhere;
    }

    .batch-created {
        color: var(--primary);
        text-decoration: underline;
        text-underline-offset: 0.2em;
        white-space: nowrap;

        transition: color var(--transition-fast);

        &:hover {
            color: var(--primary-hover);
        }
    }

    .batch-failed {
        color: var(--danger-text);
        text-align: right;
    }
</style>
