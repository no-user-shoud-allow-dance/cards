<script lang="ts">
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import {
        Button,
        Card,
        Chip,
        DeckPreview,
        DeckSourceEditor,
        ImageIcon,
        IMAGE_ACCEPT,
        Spinner,
        TextInput,
        decks,
        folderLabel,
        storeImageToken,
    } from "#components";
    import type { LoadedDeck } from "#components";
    import type { FlashCard } from "#components/model/deckView";
    import { core, imagesStore, kkimgRefs, messages, readDraftDeck } from "#lib";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    let { data } = $props();
    // The (deck) layout renders this page only when the deck exists.
    let deck = $derived(decks.load(data.slug) as LoadedDeck);

    // Effective pure mode, compiled into the deck: the preview shows
    // the cards exactly as the deck page would render them.
    const pureMode = $derived(deck.pureModeEnabled);

    // This route is the editor: the one surface that sees raw markdown
    // (L0) directly. Everything below the editor works on the parsed
    // DeckDocument (preview) or on error codes (validation).
    let raw = $state("");
    let initialized = $state(false);
    let busy = $state(false);
    let saveError = $state<string | null>(null);

    // Save flow: "Speichern" first switches to the folder-choosing scene;
    // only the confirm there persists content + folder.
    let choosingFolder = $state(false);
    let folderValue = $state("");

    // H14: the error strip lives at the bottom of the editor pane and
    // scrolls into view when errors appear/change.
    let errorsStrip = $state<HTMLElement | null>(null);

    $effect(() => {
        void errors.length;
        errorsStrip?.scrollIntoView({ block: "nearest" });
    });

    $effect(() => {
        if (initialized) return;
        void decks.getRaw(data.slug).then((stored) => {
            if (!initialized && stored !== null) {
                // A stashed draft (invalid upload/import) opens in the
                // editor instead of the stored barebones source.
                const draft = readDraftDeck();
                raw = draft?.raw ?? stored;
                initialized = true;
            }
        });
    });

    // One parse per keystroke feeds both the live preview (doc) and the
    // error list — every line error is listed before saving is possible.
    const parsed = $derived(core.parseCollect(core.makeRawMarkdown(raw)));
    const doc = $derived(parsed.doc);
    const errors = $derived(
        raw.trim() ? parsed.errors.map((e) => messages.errorMessage(e.code)) : []
    );

    // ── Hover sync: preview row ⇄ source line (items 1+2). ──────────
    // `hoveredCard` is the preview row under the pointer (its id is the
    // card index there); `activeLine` is the editor's caret/hover line.
    let hoveredCard = $state<number | null>(null);
    let activeLine = $state<number | null>(null);

    // ── Local images („Lokale Bilder"): the toolbar's „Bild" button
    // shares the editor's paste/drop insert path through the
    // registered insert function; uploads need IndexedDB.
    let fileInput = $state<HTMLInputElement | null>(null);
    let insertAtCursor: ((text: string) => void) | null = null;
    const imagesAvailable = $derived(imagesStore.available);
    const hasLocalImages = $derived(kkimgRefs(raw).length > 0);

    /** The „Bild" button: picked files go through the shared insert path. */
    async function pickImages(event: Event): Promise<void> {
        const input = event.currentTarget as HTMLInputElement;
        const files = [...(input.files ?? [])];
        input.value = ""; // allow picking the same file again
        for (const file of files) {
            const token = await storeImageToken(file);
            if (token !== null) insertAtCursor?.(token);
        }
    }

    const cardLines = $derived(parsed.cardLines);

    // Preview → source: the source line that defines the hovered card.
    const hoveredLine = $derived(hoveredCard !== null ? (cardLines[hoveredCard] ?? null) : null);

    // Source → preview: the first card defined on the active line
    // (blank/comment/title lines match no card).
    const activeCardId = $derived.by(() => {
        if (activeLine === null) return null;
        const index = cardLines.indexOf(activeLine);
        return index === -1 ? null : `${index}`;
    });

    function onHoverCard(card: FlashCard | null): void {
        hoveredCard = card === null ? null : Number(card.id);
    }

    function onActiveLine(line: number | null): void {
        activeLine = line;
    }

    // Formats the raw markdown in place (currently: blank lines around
    // the title). Safe on invalid intermediate states — no title, no-op.
    function format(): void {
        raw = core.formatDeckSource(raw);
    }

    // "Speichern": a draft picks its folder on the first save (the
    // overlay); a saved deck keeps its folder and persists directly.
    function save(): void {
        saveError = null;
        if (errors.length > 0) {
            saveError = UI.saveBlocked;
            return;
        }
        if (deck.folders.includes(core.DRAFT_FOLDER)) {
            folderValue = folderLabel(deck.folders);
            choosingFolder = true;
            return;
        }
        void persist();
    }

    // Shared persist step of both save paths: content first, then the
    // draft's folder move (if any) — one write path, one error path.
    async function persist(move?: { folder: string }): Promise<void> {
        busy = true;
        try {
            await decks.updateRaw(deck.slug, raw);
            if (move) {
                await decks.update(deck.slug, {
                    folder: move.folder,
                    dropFolders: [core.DRAFT_FOLDER],
                });
            }
            goto(resolve("/(deck)/deck/[slug]", { slug: deck.slug }));
        } catch (error) {
            // Map the code at the boundary (e.g. FOLDER_RESERVED_PREFIX
            // for a "#…" folder name) — never show the raw error code.
            saveError = core.isNscError(error) ? messages.errorMessage(error.code) : UI.saveFailed;
            busy = false;
            choosingFolder = false;
        }
    }

    // The folder scene's confirm: persist content, then move the deck to
    // the chosen folder — the `#drafts` tag is dropped on the first save.
    function confirmSave(): void {
        void persist({ folder: folderValue });
    }
</script>

<svelte:head>
    <title>{UI.titleEdit} – NSC</title>
    <link rel="canonical" href={canonicalUrl(`/edit/${deck.slug}`)} />
    <meta property="og:url" content={canonicalUrl(`/edit/${deck.slug}`)} />
</svelte:head>

<!-- Fullscreen editor: no content-width cap, no auto margins — the
     freed horizontal space hosts the live preview next to the source. -->
<div class="editor-shell">
    <div class="editor-grid">
        <section class="pane editor-pane" aria-label={UI.editorSourceAria}>
            <div class="pane-head">
                <h2 class="pane-label">{UI.editorSourceLabel}</h2>
                <div class="pane-actions">
                    <Button
                        variant="secondary"
                        class="format-btn"
                        onclick={format}
                        title={UI.formatTitle}
                    >
                        {UI.formatAction}
                    </Button>
                    <!-- „Bild": the file picker for local images — the shared
                         paste/drop insert path, disabled without IndexedDB. -->
                    <Button
                        variant="secondary"
                        class="image-btn"
                        onclick={() => fileInput?.click()}
                        disabled={!imagesAvailable}
                        title={imagesAvailable ? UI.imageInsert : UI.imageStorageUnavailable}
                    >
                        {#snippet leading()}<ImageIcon size={15} />{/snippet}
                        {UI.imageInsert}
                    </Button>
                    <input
                        bind:this={fileInput}
                        class="image-input"
                        type="file"
                        accept={IMAGE_ACCEPT}
                        multiple
                        onchange={pickImages}
                    />
                </div>
            </div>
            {#if !initialized}
                <div class="pane-loading">
                    <Spinner size={28} label={UI.loadingDeck} />
                </div>
            {/if}
            <DeckSourceEditor
                bind:value={raw}
                errors={parsed.errors}
                ariaLabel={UI.editorSourceAria}
                highlightLine={hoveredLine}
                {onActiveLine}
                onInsertReady={(insert) => (insertAtCursor = insert)}
            />
            {#if hasLocalImages}
                <p class="local-images-note">
                    {UI.localImages}: {UI.imageFallbackAvailable}
                </p>
            {/if}
            {#if errors.length > 0}
                <!-- H14: parse errors as a bottom strip of the editor pane,
                     with a count badge, auto-scrolled into view. -->
                <div class="errors-strip" bind:this={errorsStrip}>
                    <span class="errors-head">
                        <Chip tone="danger" size="sm">{UI.errorsCount(errors.length)}</Chip>
                    </span>
                    <ul class="errors">
                        {#each errors as err (err)}
                            <li>{err}</li>
                        {/each}
                    </ul>
                </div>
            {/if}
        </section>
        <aside class="pane preview-pane" aria-label={UI.editorPreviewAria}>
            <div class="pane-head">
                <h2 class="pane-label">{UI.editorPreviewLabel}</h2>
                {#if deck.pureMode}
                    <span class="pure-note">{UI.pureMode}: {UI.pureModeState(pureMode)}</span>
                {/if}
            </div>
            <DeckPreview {doc} {pureMode} activeId={activeCardId} {onHoverCard} />
        </aside>
    </div>

    {#if saveError}
        <p class="note-error">{saveError}</p>
    {/if}

    <div class="header-actions">
        <Button
            variant="primary"
            onclick={save}
            disabled={errors.length > 0}
            {busy}
            busyLabel={UI.busySaving}
        >
            {UI.saveAction}
        </Button>
        <Button href={resolve("/(deck)/deck/[slug]", { slug: deck.slug })}>
            {UI.pairingConsentCancel}
        </Button>
    </div>

    {#if choosingFolder}
        <!-- H14: the folder-choosing save step is an overlay dialog — the
             markdown stays visible behind it. -->
        <div class="folder-overlay">
            <Card class="folder-scene" padding="lg" aria-label={UI.folderChooseTitle}>
                <h2 class="scene-title">{UI.folderChooseTitle}</h2>
                <p class="scene-hint">{UI.folderChooseHint(deck.name)}</p>
                <TextInput label={UI.folderInputLabel} id="save-folder" bind:value={folderValue} />
                <div class="scene-actions">
                    <Button
                        variant="primary"
                        onclick={confirmSave}
                        disabled={!folderValue.trim()}
                        {busy}
                        busyLabel={UI.busySaving}
                    >
                        {UI.saveAction}
                    </Button>
                    <Button onclick={() => (choosingFolder = false)}>{UI.backToEditor}</Button>
                </div>
                {#if saveError}
                    <p class="note-error">{saveError}</p>
                {/if}
            </Card>
        </div>
    {/if}
</div>

<style lang="postcss">
    /* Fullscreen: full width, no auto margins, fills the viewport below
       the (compact) header and above the footer. */
    .editor-shell {
        display: flex;
        flex-direction: column;

        width: 100%;
        min-height: calc(100dvh - var(--header-h) - var(--footer-h));
        margin-inline: 0;
        padding: 0rem clamp(1rem, 2.5dvw, 2.5rem) 2rem;
    }

    /* H14: the folder-choosing save step floats over the editor as an
       overlay — the markdown context stays visible behind it. */
    .folder-overlay {
        position: fixed;
        inset: 0;
        z-index: 40;

        display: grid;
        place-items: center;

        padding: 1rem;

        background: var(--backdrop);
    }

    :global(.folder-scene) {
        width: min(100%, 32rem);
    }

    .scene-title {
        margin: 0 0 0.4rem;
        font-size: 1.15rem;
        font-weight: 600;
    }

    .scene-hint {
        margin: 0 0 1rem;

        color: var(--text-muted);
        font-size: var(--fs-3);
        line-height: 1.6;
    }

    .scene-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;

        margin-top: 1.1rem;
    }

    .header-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 0.75rem;
        width: 100%;

        margin-top: 0.6rem;
    }

    /* Two panes side by side: highlighted source left, live preview
       right. Both fill the remaining viewport height and scroll
       internally. */
    .editor-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
        gap: 1.25rem;

        flex: 1;
        min-height: 0;
        margin-top: 0.5rem;
    }

    .pane {
        display: flex;
        flex-direction: column;

        height: calc(100dvh - var(--header-h) - 1.65rem);
    }

    /* H14: sticky pane headers — the labels stay put while a pane scrolls. */
    .pane-head {
        position: sticky;
        top: 0;
        z-index: 5;

        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        min-height: 2.3rem;

        margin: 0 0 0.5rem;
        padding-block: 0.3rem;

        background: var(--bg);

        & .pane-label {
            margin-bottom: 0;
        }
    }

    .pure-note {
        color: var(--text-muted);
        font-size: var(--fs-2);
        font-weight: 500;
    }

    .pane-label {
        margin: 0 0 0.5rem;

        color: var(--text-muted);
        font: var(--font-label);
        font-size: var(--fs-2);
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    /* The editor pane stays blank until the stored raw markdown has
       resolved — a small spinner marks the wait. */
    .pane-loading {
        display: grid;
        flex: 1;
        place-items: center;
        min-height: 8rem;
    }

    /* Compact toolbar buttons next to the pane label (Formatieren, Bild). */
    .pane-head :global(.btn.format-btn),
    .pane-head :global(.btn.image-btn) {
        min-height: 1.9rem;
        padding: 0.3rem 0.8rem;

        font-size: var(--fs-3);
    }

    /* The pane-head's button row (Formatieren + Bild). */
    .pane-actions {
        display: flex;
        align-items: center;
        gap: 0.5rem;
    }

    /* The file picker is triggered by the „Bild" button only. */
    .image-input {
        display: none;
    }

    /* Muted one-liner when the source references local images. */
    .local-images-note {
        margin: 0.4rem 0 0;

        color: var(--text-muted);
        font-size: var(--fs-3);
        line-height: 1.5;
    }

    /* H14: error strip at the bottom of the editor pane. */
    .errors-strip {
        margin-top: 0.6rem;
        padding: 0.6rem 0.75rem;

        border: 1px solid var(--danger-border);
        border-radius: var(--radius-md);

        background: var(--danger-bg);
    }

    .errors-head {
        display: block;
        margin-bottom: 0.35rem;
    }

    .errors {
        margin: 0;
        padding-left: 1.1rem;

        color: var(--danger-text);
        font-size: var(--fs-3);
        line-height: 1.6;
    }

    .note-error {
        margin: 0.75rem 0;

        color: var(--danger-text);
        font-size: var(--fs-3);
        line-height: 1.6;
    }

    /* Narrow viewports stack the panes; the editor keeps a fixed share
       of the viewport, the preview flows below with its own cap. */
    @media (max-width: 900px) {
        .editor-grid {
            grid-template-columns: 1fr;
            flex: none;
        }
    }

    @media (max-width: 540px) {
        .editor-shell {
            padding: 1rem 0.75rem 1.5rem;
        }

        .editor-grid {
            gap: 1rem;
        }
    }
</style>
