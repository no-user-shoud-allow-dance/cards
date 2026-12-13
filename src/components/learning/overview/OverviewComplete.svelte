<script lang="ts">
    import { resolve } from "$app/paths";
    import { fade } from "svelte/transition";
    import Button from "#components/shared/ui/Button.svelte";
    import { UI } from "#messages/locale.svelte";

    let {
        slug,
        totalCards,
        isSet = false,
    }: {
        slug: string;
        totalCards: number;
        /** Set sessions: the links lead to the set pages, not the deck's. */
        isSet?: boolean;
    } = $props();
</script>

<div class="overview-done" in:fade={{ duration: 250 }}>
    <h2>{UI.overviewDoneTitle}</h2>
    <p>
        {UI.overviewDoneText(totalCards)}
    </p>
    <div class="overview-done-actions">
        <Button
            variant="secondary"
            class="done-btn"
            href={isSet
                ? resolve("/sets/[slug]", { slug })
                : resolve("/(deck)/deck/[slug]", { slug })}
        >
            {UI.backToDeck}
        </Button>
        <Button
            variant="primary"
            class="done-btn"
            href={isSet
                ? resolve("/sets/[slug]/cram", { slug })
                : resolve("/(deck)/cram/[slug]", { slug })}
        >
            {UI.startStudy}
            <span aria-hidden="true">→</span>
        </Button>
    </div>
</div>

<style lang="postcss">
    .overview-done {
        padding: clamp(2rem, 7dvw, 4rem) 1.5rem;
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);

        background: var(--surface);
        box-shadow: var(--shadow-card);

        text-align: center;

        & h2 {
            margin: 0 0 0.6rem;

            font-size: 1.6rem;
            font-weight: 600;
            letter-spacing: -0.01em;
        }

        & p {
            max-width: 32rem;
            margin: 0 auto 1.5rem;

            color: var(--text-muted);
            font-size: var(--fs-5);
            line-height: 1.65;
        }
    }

    .overview-done-actions {
        width: 100%;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
    }

    @media (max-width: 540px) {
        .overview-done-actions {
            flex-direction: column;

            & :global(.done-btn) {
                width: 100%;
            }
        }
    }
</style>
