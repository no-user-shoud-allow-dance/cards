<script lang="ts">
    import { resolve } from "$app/paths";
    import { fade } from "svelte/transition";
    import { BOX_COUNT } from "#lib/core/learning/leitner";
    import { ErrorCode } from "#lib/core/errors";
    import type { CardId } from "#lib/core/deck/ids";
    import { decks } from "#components/model/decks.svelte";
    import { sets } from "#components/model/sets.svelte";
    import type { FlashCard } from "#components/model/deckView";
    import { errorMessage, UI } from "#messages/locale.svelte";
    import BoxStrip from "#components/learning/BoxStrip.svelte";
    import ClockIcon from "#components/icons/ClockIcon.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import ResetButton from "#components/shared/ResetButton.svelte";
    import ResetProgress from "#components/shared/ResetProgress.svelte";

    let {
        slug,
        cardIds,
        cardIdsByDeck = null,
        problemCards = null,
        tag = null,
        empty = false,
    }: {
        slug: string;
        cardIds: CardId[];
        /**
         * Set sessions: the session's card ids grouped per member deck.
         * Present = the slug is a set slug (back link + summed values);
         * the progress reset dispatches once per member deck.
         */
        cardIdsByDeck?: Record<string, CardId[]> | null;
        /**
         * Problem sessions (the „Problemrunde") pass their own cards,
         * compiled live: the synthesized "problem" slug resolves to no
         * deck or set, so the completion values come from here.
         */
        problemCards?: FlashCard[] | null;
        /** The run's active tag filter (`?tag=`); null = the whole deck. */
        tag?: string | null;
        /** The filter matched no card (unknown tag, or all its cards mooned). */
        empty?: boolean;
    } = $props();

    const isSet = $derived(cardIdsByDeck !== null);
    const isProblem = $derived(problemCards !== null);

    // Deck sessions read their deck, set sessions their compiled set —
    // both arrive through the facades, fully compiled. Problem sessions
    // receive their own cards, compiled live.
    const sessionCards = $derived(
        isProblem
            ? (problemCards ?? [])
            : ((isSet ? sets.load(slug)?.cards : decks.load(slug)?.cards) ?? [])
    );

    // The problem session's study time is credited per deck (per-slug
    // buckets) — there is no single total to show here.
    const studyTimeMs = $derived(
        isProblem
            ? 0
            : ((isSet ? sets.load(slug)?.studyTimeMs : decks.load(slug)?.studyTimeMs) ?? 0)
    );

    // H6: the celebration is the box strip filling up to "Gelernt" — it
    // shows what actually happened during the session.
    const boxCounts = $derived.by(() => {
        const included = isSet
            ? new Set(Object.values(cardIdsByDeck ?? {}).flat())
            : new Set(cardIds);
        const counts = Array.from({ length: BOX_COUNT }, () => 0);
        for (const card of sessionCards) {
            if (!included.has(card.cardId)) continue;
            const box = card.state?.box ?? 1;
            if (box >= 1 && box <= BOX_COUNT) counts[box - 1]!++;
        }
        return counts;
    });

    // A set's progress lives per deck — the reset dispatches once per member.
    function resetSetProgress(): void {
        for (const [deckSlug, ids] of Object.entries(cardIdsByDeck ?? {})) {
            void decks.resetCards(deckSlug, ids);
        }
    }
</script>

<div class="done" in:fade={{ duration: 250 }}>
    <h2>{UI.doneTitle}</h2>
    {#if tag}
        <p class="done-session">{UI.tagSessionOf(tag)}</p>
    {/if}
    <!-- The exhausted-filter variant reuses the SESSION_EMPTY sentence
         for its status line (the error is never thrown here). -->
    <p>{empty ? errorMessage(ErrorCode.SESSION_EMPTY) : UI.doneAllLearned}</p>

    <div class="done-strip">
        <BoxStrip counts={boxCounts} variant="labeled" animate />
    </div>

    {#if studyTimeMs > 0}
        <p class="done-time">
            <ClockIcon size={14} />
            {UI.studyTimeTotal(UI.studyTime(studyTimeMs))}
        </p>
    {/if}

    <div class="done-actions">
        <Button
            variant="secondary"
            class="done-btn"
            href={isProblem
                ? resolve("/stats")
                : isSet
                  ? resolve("/sets/[slug]", { slug })
                  : resolve("/(deck)/deck/[slug]", { slug })}
        >
            {isProblem ? UI.statsToStats : UI.backToDeck}
        </Button>
        {#if isSet}
            <ResetButton
                class="done-btn"
                label={UI.resetProgress}
                confirmText={UI.resetProgressConfirm}
                onReset={resetSetProgress}
            />
        {:else if !isProblem}
            <!-- The remediation session never resets: the cards stay
                 what they are (plan #9). -->
            <ResetProgress {cardIds} {slug} class="done-btn" />
        {/if}
    </div>
</div>

<style lang="postcss">
    .done {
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

        /* Context line of a tag-filtered run: "Lernrunde: #verbs". */
        & .done-session {
            max-width: 32rem;
            margin: 0 auto 0.6rem;

            color: var(--text);
            font-size: var(--fs-4);
            font-weight: 600;
        }

        & p {
            max-width: 32rem;
            margin: 0 auto 1.5rem;

            color: var(--text-muted);
            font-size: var(--fs-5);
            line-height: 1.65;
        }

        & .done-time {
            display: inline-flex;
            align-items: center;
            gap: 0.35rem;

            margin-top: -0.9rem;

            color: var(--text);
            font-weight: 600;
        }
    }

    .done-strip {
        max-width: 26rem;
        margin: 0 auto 1.5rem;
    }

    .done-actions {
        width: 100%;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
    }

    @media (max-width: 540px) {
        .done-actions {
            flex-direction: column;

            & :global(.done-btn) {
                width: 100%;
            }
        }
    }
</style>
