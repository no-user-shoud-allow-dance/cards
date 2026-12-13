<script lang="ts">
    import { onMount } from "svelte";
    import { errorLinesOf, highlightDeckSource } from "#lib/core/deck/highlight";
    import type { NscError } from "#lib/core/errors";
    import { storeImageToken } from "#components/model/imageInsert";

    /**
     * Raw deck-markdown editor with syntax highlighting and
     * squiggle underlines on lines that carry a parse error. A
     * transparent textarea sits on top of a highlight layer that
     * renders the tokenized source (core/deck/highlight.ts); both
     * layers share font, padding and scrolling, so the colored tokens
     * align exactly with the caret text. The textarea is the only
     * interactive layer; the highlight layer is aria-hidden and
     * pointer-transparent. (A div with white-space: pre, not a <pre>,
     * so the compiler's whitespace removal keeps the token stream
     * byte-exact.)
     *
     * Hover sync (edit page): `highlightLine` paints a translucent
     * stripe over the hovered preview card's source line (the stripe
     * lives in the highlight layer, so it scrolls with the content,
     * and the editor scrolls minimally to reveal it); the textarea
     * reports its active line — caret line plus pointer hover — via
     * `onActiveLine`. Both props are optional; other callers see no
     * change.
     */
    let {
        value = $bindable(""),
        ariaLabel = "Stapel-Markdown bearbeiten",
        errors = [],
        highlightLine = null,
        onActiveLine,
        onInsertReady,
    }: {
        value?: string;
        ariaLabel?: string;
        /** Parse errors of `value`; their lines get a wavy underline. */
        errors?: NscError[];
        /** 1-based source line painted as the hover stripe (preview → source). */
        highlightLine?: number | null;
        /** Reports the active source line: caret line and pointer hover (source → preview). */
        onActiveLine?: (line: number | null) => void;
        /**
         * Registers this editor's insert-at-caret function — the
         * toolbar's „Bild" button lives on the page and shares the
         * paste/drop insert path through it.
         */
        onInsertReady?: (insert: (text: string) => void) => void;
    } = $props();

    // Token texts concatenate back to `value` exactly (round-trip
    // invariant of the tokenizer), so the layers never drift apart.
    const tokens = $derived(highlightDeckSource(value, errorLinesOf(errors)));

    let highlightLayer = $state<HTMLDivElement | null>(null);
    let inputEl = $state<HTMLTextAreaElement | null>(null);

    // Line metrics of both layers (shared by construction), measured
    // once on mount — the stripe and the pointer→line math rely on them.
    let lineHeightPx = $state<number | null>(null);
    let paddingTopPx = $state(0);

    onMount(() => {
        const input = inputEl;
        if (!input) return;
        onInsertReady?.(insertAtCursor);
        const styles = getComputedStyle(input);
        const lineHeight = parseFloat(styles.lineHeight);
        lineHeightPx = Number.isFinite(lineHeight)
            ? lineHeight
            : parseFloat(styles.fontSize) * 1.55;
        paddingTopPx = parseFloat(styles.paddingTop) || 0;
    });

    function syncScroll(event: Event): void {
        const layer = highlightLayer;
        const input = event.currentTarget as HTMLTextAreaElement;
        if (layer) {
            layer.scrollTop = input.scrollTop;
            layer.scrollLeft = input.scrollLeft;
        }
    }

    // ── Source → preview: report the active source line. ─────────────

    /** The 1-based line the caret sits on. */
    function caretLine(input: HTMLTextAreaElement): number {
        return value.slice(0, input.selectionStart ?? 0).split("\n").length;
    }

    function reportCaret(event: Event): void {
        if (!onActiveLine) return;
        onActiveLine(caretLine(event.currentTarget as HTMLTextAreaElement));
    }

    // ── Local images: paste/drop insert („Lokale Bilder"). ───────────

    /**
     * Inserts text at the caret, replacing the selection; the caret
     * lands after it. The insert goes through execCommand so it joins
     * the textarea's native undo stack (an undo reverts the token);
     * the value-splice fallback covers browsers that refuse the
     * command.
     */
    function insertAtCursor(text: string): void {
        const input = inputEl;
        if (!input) return;
        input.focus();
        if (document.execCommand("insertText", false, text)) {
            onActiveLine?.(caretLine(input));
            return;
        }
        const start = input.selectionStart ?? value.length;
        const end = input.selectionEnd ?? start;
        value = value.slice(0, start) + text + value.slice(end);
        const caret = start + text.length;
        requestAnimationFrame(() => {
            input.focus();
            input.setSelectionRange(caret, caret);
            onActiveLine?.(caretLine(input));
        });
    }

    /** The image files of a paste/drop; non-image files are left to the browser. */
    function imageFilesOf(files: FileList | undefined | null): File[] {
        return [...(files ?? [])].filter((file) => file.type.startsWith("image/"));
    }

    /** Stores each image file and inserts its `![alt](kkimg:hash)` token at the caret. */
    async function insertImageFiles(files: File[]): Promise<void> {
        for (const file of files) {
            const token = await storeImageToken(file);
            if (token !== null) insertAtCursor(token);
        }
    }

    async function handlePaste(event: ClipboardEvent): Promise<void> {
        const files = imageFilesOf(event.clipboardData?.files);
        if (files.length === 0) return; // non-image paste: untouched
        event.preventDefault();
        await insertImageFiles(files);
    }

    /** File drops need the dragover default prevented to be droppable at all. */
    function allowFileDrop(event: DragEvent): void {
        if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
    }

    async function handleDrop(event: DragEvent): Promise<void> {
        const files = imageFilesOf(event.dataTransfer?.files);
        if (files.length === 0) return;
        event.preventDefault();
        await insertImageFiles(files);
    }

    /** Pointer hover: exact math — `wrap="off"` gives every line one row. */
    function reportPointerLine(event: PointerEvent): void {
        if (!onActiveLine || lineHeightPx === null) return;
        const input = event.currentTarget as HTMLTextAreaElement;
        const offset = event.offsetY + input.scrollTop - paddingTopPx;
        const line = Math.floor(offset / lineHeightPx) + 1;
        const total = value.split("\n").length;
        onActiveLine(Math.min(Math.max(line, 1), total));
    }

    // ── Preview → source: keep the highlighted line in view. ─────────

    const stripe = $derived.by(() => {
        if (highlightLine === null || lineHeightPx === null) return null;
        return {
            top: paddingTopPx + (highlightLine - 1) * lineHeightPx,
            height: lineHeightPx,
        };
    });

    // Minimal reveal: scroll only when the stripe's line is outside the
    // visible range — otherwise the highlight would be invisible.
    $effect(() => {
        const line = highlightLine;
        const input = inputEl;
        if (line === null || !input || lineHeightPx === null) return;
        const top = paddingTopPx + (line - 1) * lineHeightPx;
        const bottom = top + lineHeightPx;
        if (top < input.scrollTop) {
            input.scrollTop = top;
        } else if (bottom > input.scrollTop + input.clientHeight) {
            input.scrollTop = bottom - input.clientHeight;
        }
    });
</script>

<div class="source-editor">
    <!-- One line, no inter-tag whitespace: the rendered token texts must
         concatenate byte-exact to the textarea value. The stripe div
         carries no text, so it does not affect the round-trip. -->
    <div class="layer highlight-layer" aria-hidden="true" bind:this={highlightLayer}>
        {#if stripe}
            <div
                class="line-stripe"
                style:top="{stripe.top}px"
                style:height="{stripe.height}px"
            ></div>
        {/if}
        {#each tokens as token, i (i)}
            <span
                class="hl hl-{token.type}{token.style ? ` hl-${token.style}` : ''}"
                class:hl-error={token.error === true}
            >
                {token.text}
            </span>
        {/each}
        <span class="hl hl-text">&NewLine;</span>
    </div>
    <textarea
        class="layer input-layer"
        bind:this={inputEl}
        bind:value
        onscroll={syncScroll}
        onselect={reportCaret}
        onkeyup={reportCaret}
        onclick={reportCaret}
        onpaste={handlePaste}
        ondragover={allowFileDrop}
        ondrop={handleDrop}
        onpointermove={onActiveLine ? reportPointerLine : undefined}
        onpointerleave={onActiveLine ? () => onActiveLine?.(null) : undefined}
        spellcheck="false"
        wrap="off"
        aria-label={ariaLabel}></textarea>
</div>

<style lang="postcss">
    .source-editor {
        position: relative;

        flex: 1;
        min-height: 20rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-lg);

        background: var(--surface);
        box-shadow: var(--shadow-card);

        overflow: hidden;

        &:focus-within {
            border-color: var(--primary);
            outline: 2px solid var(--focus-ring);
        }
    }

    /* Both layers occupy the same box with identical typography, so
       every token sits exactly under its characters in the textarea. */
    .layer {
        position: absolute;
        inset: 0;

        margin: 0;
        padding: 0.75rem 0.9rem;
        border: 0;

        font-family: var(--family-mono);
        font-size: var(--fs-3);
        line-height: 1.55;
        white-space: pre;
        tab-size: 4;

        overflow: auto;

        scrollbar-width: thin;
    }

    .highlight-layer {
        pointer-events: none;

        background: transparent;
        color: var(--text);
    }

    /* The textarea shows only the caret and the selection; the visible
       text comes from the highlight layer below. */
    .input-layer {
        background: transparent;
        color: transparent;
        caret-color: var(--text);

        resize: none;
        outline: none;

        &::selection {
            background: var(--focus-ring);
            color: transparent;
        }
    }

    /* ── Token colors ── */

    .hl-frontmatter-delimiter {
        color: var(--border-strong);
        font-weight: 700;
    }

    .hl-frontmatter-key {
        color: var(--primary);
        font-weight: 600;
    }

    .hl-frontmatter-value {
        color: var(--text);
    }

    .hl-title-marker,
    .hl-title-text {
        color: var(--primary);
        font-weight: 700;
    }

    .hl-comment {
        color: var(--text-muted);
        font-style: italic;
    }

    .hl-separator {
        color: var(--text-muted);
        font-weight: 700;
    }

    .hl-tag {
        color: var(--overview);
        font-weight: 600;
    }

    .hl-moon {
        color: var(--stone-text);
        font-weight: 700;
    }

    .hl-delim {
        color: var(--primary);
    }

    .hl-hint {
        color: var(--warning-text);
        font-weight: 700;
    }

    .hl-image {
        padding: 0 0.1em;

        border-radius: var(--radius-sm);

        background: var(--primary-soft);
        color: var(--primary);
    }

    /* Squiggle under every token on a line with a parse error. */
    .hl-error {
        text-decoration-line: underline;
        text-decoration-style: dotted;
        text-decoration-color: var(--danger-text);
        text-decoration-thickness: 0.1em;
        text-underline-offset: 0.1em;

        &::after {
            content: "<- Fehler";
            position: absolute;
            right: 0;

            color: var(--danger-text);
            font-style: italic;
            text-decoration-line: underline;
            text-decoration-style: dotted;
            text-decoration-color: var(--danger-text);
            text-decoration-thickness: 0.1em;
            text-underline-offset: 0.1em;
        }
    }

    /* Hover-sync stripe (preview → source): a translucent primary wash
       over the hovered card's source line. It sits in the highlight
       layer (its containing block), so it scrolls with the content in
       both axes; purely visual — the layer is aria-hidden. */
    .line-stripe {
        position: absolute;
        left: 0;
        right: 0;

        pointer-events: none;

        background: color-mix(in srgb, var(--primary) 8%, transparent);
    }
</style>
