<script lang="ts">
    import { UI } from "#messages/locale.svelte";
    import CheckIcon from "#components/icons/CheckIcon.svelte";

    /**
     * The typing-mode controls (cram pages only; undefined hides the whole
     * typing UI). Grouped into one object per the ≤ 3-props review rule.
     */
    interface TypingControls {
        /** The session's typing toggle state (the pressed state). */
        active: boolean;
        /** The current typed value (the input's value). */
        value: string;
        /** A wrong answer's reveal is up: the input becomes the advance button. */
        reveal: boolean;
        onToggle: () => void;
        onInput: (value: string) => void;
        /** Enter (input keydown, submit button, or window key). */
        onSubmit: () => void;
        /** Escape: clears the typed string. */
        onClear: () => void;
        /** Enter while the reveal is up: back to the next card. */
        onAdvance: () => void;
    }

    let {
        revealed,
        isOverview = false,
        canGoBack,
        onGoBack,
        onFlip,
        onNext,
        onWrong,
        onRight,
        onHelp,
        onMnemonic,
        typing,
    }: {
        revealed: boolean;
        isOverview?: boolean;
        canGoBack: boolean;
        onGoBack: () => void;
        onFlip?: () => void;
        onNext?: () => void;
        onWrong?: () => void;
        onRight?: () => void;
        onHelp: () => void;
        onMnemonic: () => void;
        typing?: TypingControls;
    } = $props();

    // The input owns the keyboard while it is on screen: focus it when it
    // appears (toggle on, reveal dismissed). The element itself persists
    // across card changes, so the focus — and the learner's typing flow —
    // persists with it.
    let inputEl = $state<HTMLInputElement | null>(null);
    const typingActive = $derived(typing?.active ?? false);
    const typingReveal = $derived(typing?.reveal ?? false);

    $effect(() => {
        if (typingActive && !typingReveal) inputEl?.focus();
    });

    // Enter submits, Escape clears — both stop here; the window-level
    // study handler ignores editable targets either way.
    function handleInputKeydown(event: KeyboardEvent): void {
        if (!typing) return;
        if (event.key === "Enter") {
            event.preventDefault();
            typing.onSubmit();
        } else if (event.key === "Escape") {
            event.preventDefault();
            typing.onClear();
        }
    }
</script>

<div class="actions" class:is-overview={isOverview} class:is-typing={typingActive}>
    <button type="button" class="secondary undo" onclick={onGoBack} disabled={!canGoBack}>
        {UI.back}
    </button>

    {#if !isOverview && !typingActive}
        <button type="button" class="flip" onclick={onFlip}>
            {UI.flip}
            <kbd>Space</kbd>
        </button>
    {/if}

    {#if isOverview}
        <button type="button" class="next" onclick={onNext}>
            {UI.next}
            <kbd>Space</kbd>
        </button>
    {:else if typingReveal}
        <button type="button" class="next" onclick={typing?.onAdvance}>
            {UI.next}
            <kbd>Enter</kbd>
        </button>
    {:else if typingActive}
        <div class="typing-group">
            <input
                bind:this={inputEl}
                class="typed-input"
                type="text"
                value={typing?.value ?? ""}
                placeholder={UI.typeAnswerLabel}
                aria-label={UI.typeAnswerLabel}
                autocomplete="off"
                autocapitalize="none"
                spellcheck="false"
                oninput={(event) => typing?.onInput(event.currentTarget.value)}
                onkeydown={handleInputKeydown}
            />
            <button
                type="button"
                class="submit"
                onclick={typing?.onSubmit}
                aria-label={UI.typeAnswerLabel}
                title={UI.typeAnswerLabel}
            >
                <CheckIcon size={16} />
            </button>
        </div>
    {:else}
        <div class="answer-group">
            <button
                type="button"
                class="wrong"
                onclick={onWrong}
                disabled={!revealed}
                title={revealed ? "" : UI.revealFirst}
            >
                {UI.wrong}
                <kbd>W</kbd>
            </button>

            <button
                type="button"
                class="right"
                onclick={onRight}
                disabled={!revealed}
                title={revealed ? "" : UI.revealFirst}
            >
                {UI.right}
                <kbd>R</kbd>
            </button>
        </div>
    {/if}

    <button
        class="help"
        onclick={onHelp}
        disabled={!revealed && !isOverview}
        aria-label={UI.helpSearchAria}
        title={UI.helpSearchTitle}
    >
        <span aria-hidden="true">?</span>
        <kbd>H</kbd>
    </button>

    <button
        class="mnemonic"
        onclick={onMnemonic}
        disabled={!revealed && !isOverview}
        aria-label={UI.mnemonicSearchAria}
        title={UI.mnemonicSearchTitle}
    >
        <span aria-hidden="true">M</span>
        <kbd>M</kbd>
    </button>

    {#if !isOverview && typing}
        <button
            type="button"
            class="typing-toggle"
            onclick={typing.onToggle}
            aria-pressed={typing.active}
            title={UI.typingMode}
        >
            {UI.typingToggle}
        </button>
    {/if}
</div>

<style lang="postcss">
    .actions {
        display: grid;
        grid-template-columns: auto 1fr auto auto auto auto;
        grid-template-areas: "undo flip answers help mnemonic typing";
        gap: 0.6rem;
        align-items: stretch;

        & button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 0.5rem;

            min-width: 0;
            min-height: 2.8rem;
            padding: 0.7rem 0.85rem;

            border: 1px solid transparent;
            border-radius: var(--radius-md);

            font-size: var(--fs-4);
            font-weight: 600;
            white-space: nowrap;

            transition:
                background var(--transition-fast),
                border-color var(--transition-fast),
                color var(--transition-fast),
                opacity var(--transition-fast);
        }
    }

    /* Overview mode: no flip button — Weiter takes the center column */
    .actions.is-overview {
        grid-template-columns: auto 1fr auto auto;
        grid-template-areas: "undo answers help mnemonic";
    }

    /* Typing mode: no flip button — the input (or the reveal's Weiter)
       takes the center column; the toggle stays at the row's end. */
    .actions.is-typing {
        grid-template-columns: auto 1fr auto auto auto;
        grid-template-areas: "undo answers help mnemonic typing";
    }

    .undo {
        grid-area: undo;
    }

    .flip {
        grid-area: flip;
    }

    .answer-group {
        grid-area: answers;

        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.6rem;
    }

    .next {
        grid-area: answers;
    }

    .typing-group {
        grid-area: answers;

        display: grid;
        grid-template-columns: 1fr auto;
        gap: 0.6rem;
    }

    .help {
        grid-area: help;
    }

    .mnemonic {
        grid-area: mnemonic;
    }

    .typing-toggle {
        grid-area: typing;
    }

    .actions button:disabled {
        opacity: 0.4;
    }

    /* Flip is the primary action — visually distinct through weight, not color */
    .actions .flip {
        border-color: var(--border-strong);
        background: var(--surface);
        color: var(--text);
        font-weight: 700;
    }

    .actions .flip:hover:not(:disabled) {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
    }

    /* Next is the forward action in overview mode — same visual weight as flip */
    .actions .next {
        border-color: var(--border-strong);
        background: var(--surface);
        color: var(--text);
        font-weight: 700;
    }

    .actions .next:hover:not(:disabled) {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
    }

    .actions .secondary {
        border-color: var(--border);
        background: var(--surface);
        color: var(--text-muted);
    }

    .actions .secondary:hover:not(:disabled) {
        border-color: var(--border-strong);
        background: var(--surface-hover);
        color: var(--text);
    }

    .actions .right {
        border-color: transparent;
        background: var(--success-text);
        color: var(--surface);
    }

    .actions .right:hover:not(:disabled) {
        background: color-mix(in srgb, var(--success-text) 88%, black);
    }

    .actions .right kbd {
        border-color: rgb(0 0 0 / 18%);
        background: rgb(0 0 0 / 10%);
        color: inherit;
    }

    .actions .wrong {
        border-color: var(--danger-border);
        background: transparent;
        color: var(--danger-text);
    }

    .actions .wrong:hover:not(:disabled) {
        background: var(--danger-bg);
    }

    .actions .help,
    .actions .mnemonic,
    .actions .typing-toggle {
        padding-inline: 0.65rem;

        border-color: var(--border);
        border-radius: var(--radius-pill);

        background: var(--surface);
        color: var(--text-muted);
        font-size: 1rem;
    }

    .actions .help:hover:not(:disabled),
    .actions .mnemonic:hover:not(:disabled),
    .actions .typing-toggle:hover:not(:disabled) {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
    }

    /* The pressed toggle marks the active mode (same tones as a hover). */
    .actions .typing-toggle[aria-pressed="true"] {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
        font-weight: 600;
    }

    /* The typed answer mirrors the primary buttons' weight without
       competing with the card's prompt. */
    .typed-input {
        min-width: 0;
        padding: 0 0.85rem;

        border: 1px solid var(--border-strong);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text);

        font-size: var(--fs-4);
        font-weight: 500;

        transition:
            border-color var(--transition-fast),
            background var(--transition-fast);

        &::placeholder {
            color: var(--text-muted);
            font-weight: 400;
        }

        &:focus-visible {
            outline: 3px solid var(--focus-ring);
            outline-offset: 3px;
        }
    }

    .typing-group .submit {
        border-color: var(--border-strong);
        background: var(--surface);
        color: var(--text);
    }

    .typing-group .submit:hover {
        border-color: var(--primary);
        background: var(--primary-soft);
        color: var(--primary);
    }

    /* Touch devices have no keyboard: the key hints only take up
       space in the already crowded button rows. */
    @media (pointer: coarse) {
        .actions kbd {
            display: none;
        }
    }

    /* Mobile (cram mode): flipping happens by tapping the card itself,
       so the Umdrehen button is dropped and the remaining actions stack
       in three rows — answers, help/mnemonic, back. */
    @media (max-width: 700px) {
        .actions {
            grid-template-columns: 1fr 1fr;
            grid-template-areas:
                "answers answers"
                "help mnemonic"
                "undo typing";

            & .flip {
                display: none;
            }
        }

        /* Overview mobile: Weiter full-width on top, then Zurück, Help and M */
        .actions.is-overview {
            grid-template-columns: 1fr 1fr 1fr;
            grid-template-areas:
                "answers answers"
                "undo help mnemonic";
        }

        /* Comfortable touch targets on phones. */
        .actions {
            gap: 0.5rem;

            & button {
                min-height: 3rem;
                padding-inline: 0.65rem;
            }

            & .help,
            & .mnemonic,
            & .typing-toggle {
                width: 100%;
                border-radius: var(--radius-md);
            }

            & .undo {
                justify-self: stretch;
            }

            & .help,
            & .mnemonic,
            & .typing-toggle {
                justify-self: stretch;
            }
        }
    }
</style>
