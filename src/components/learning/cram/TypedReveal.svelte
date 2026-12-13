<script lang="ts">
    import { fade } from "svelte/transition";
    import { UI } from "#messages/locale.svelte";
    import type { TypedRevealData } from "#components/model/deckView";
    import type { DiffSpan } from "#lib/core/learning/compare";

    /**
     * The typing mode's wrong-answer reveal: the prompt, the „Leider
     * falsch" verdict, and the expected answer with its character-level
     * diff — characters the typed string aligned with render green, the
     * rest red. Shown instead of the (already advanced) next card until
     * Enter moves on.
     */
    let { reveal }: { reveal: TypedRevealData } = $props();

    type Segment = { kind: DiffSpan["kind"] | "unmarked"; text: string };

    // The diff spans cover the expected answer; anything between two
    // spans (defensive) renders unmarked.
    const segments = $derived.by(() => {
        const result: Segment[] = [];
        let cursor = 0;
        for (const span of reveal.spans) {
            if (span.start > cursor) {
                result.push({ kind: "unmarked", text: reveal.answer.slice(cursor, span.start) });
            }
            result.push({ kind: span.kind, text: reveal.answer.slice(span.start, span.end) });
            cursor = span.end;
        }
        if (cursor < reveal.answer.length) {
            result.push({ kind: "unmarked", text: reveal.answer.slice(cursor) });
        }
        return result;
    });
</script>

<div class="typed-reveal" in:fade={{ duration: 200 }}>
    <span class="prompt">{reveal.prompt}</span>

    <span class="verdict">{UI.typedWrong}</span>

    <span class="answer">
        {#each segments as segment, index (index)}
            <span class={segment.kind}>{segment.text}</span>
        {/each}
    </span>
</div>

<style lang="postcss">
    .typed-reveal {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0.85rem;

        width: 100%;
        min-height: clamp(280px, 45dvh, 440px);
        padding: clamp(1.5rem, 5dvw, 3rem);

        border: 1px solid var(--border);
        border-radius: var(--radius-lg);

        background: var(--surface-soft);
        box-shadow: var(--shadow-card);
    }

    /* The prompt stays what it was on the card: the muted hint line. */
    .prompt {
        display: block;
        max-width: 100%;

        color: var(--text-muted);
        font-size: var(--fs-4);
        font-weight: 500;
        line-height: 1.5;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
    }

    .verdict {
        padding: 0.45rem 0.9rem;

        border: 1px solid var(--danger-border);
        border-radius: var(--radius-pill);

        background: var(--danger-bg);
        color: var(--danger-text);

        font-size: var(--fs-4);
        font-weight: 700;
    }

    /* The diff-highlighted answer is the reveal's focal point. */
    .answer {
        max-width: 100%;
        margin-top: 0.35rem;
        padding-top: 1rem;

        border-top: 1px solid var(--border);

        font: var(--font-display);
        font-size: clamp(1.2rem, 2.8dvw, 1.6rem);
        line-height: 1.5;
        overflow-wrap: anywhere;
        white-space: pre-wrap;

        & .match {
            color: var(--success-text);
        }

        & .mismatch {
            color: var(--danger-text);
        }
    }
</style>
