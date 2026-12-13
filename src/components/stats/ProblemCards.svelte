<script lang="ts">
    import { resolve } from "$app/paths";
    import Button from "#components/shared/ui/Button.svelte";
    import Card from "#components/shared/ui/Card.svelte";
    import Chip from "#components/shared/ui/Chip.svelte";
    import EmptyState from "#components/shared/ui/EmptyState.svelte";
    import SectionLabel from "#components/shared/ui/SectionLabel.svelte";
    import { cardAnswer, cardPrompt } from "#components/model/display";
    import type { ProblemRow } from "#components/model/statsView";
    import { UI } from "#messages/locale.svelte";

    // The „Problemkarten" section of /stats: the cards with the most
    // wrong answers across all decks that are still unlearned (plan
    // #9). Rows are links only — grading happens in the remediation
    // session (/stats/problem), which writes through the cards' own
    // decks. The values are compiled live, so rows drop out as cards
    // graduate or decks vanish.
    let { rows }: { rows: ProblemRow[] } = $props();

    // The chip tone family of the box strips: one tone per Leitner box.
    const BOX_TONES: Record<number, "box-1" | "box-2" | "box-3" | "box-4" | "box-5" | "box-6"> = {
        1: "box-1",
        2: "box-2",
        3: "box-3",
        4: "box-4",
        5: "box-5",
        6: "box-6",
    };
    const boxTone = (box: number) => BOX_TONES[box] ?? "box-1";
</script>

<section aria-label={UI.problemCardsHeading}>
    <SectionLabel>{UI.problemCardsHeading}</SectionLabel>
    <Card padding="lg">
        {#if rows.length === 0}
            <EmptyState message={UI.problemCardsEmpty} />
        {:else}
            {#each rows as row (row.card.id)}
                <div class="problem-row">
                    <a
                        class="deck-link"
                        href={resolve("/(deck)/deck/[slug]", { slug: row.deck.slug })}
                    >
                        <Chip tone="folder">{row.deck.name}</Chip>
                    </a>
                    <span class="prompt">{cardPrompt(row.card)}</span>
                    <span class="answer">{cardAnswer(row.card)}</span>
                    <Chip tone="danger" size="sm">
                        {UI.problemLapses(row.card.state?.lapses ?? 0)}
                    </Chip>
                    <Chip tone={boxTone(row.card.state?.box ?? 1)} size="sm">
                        {UI.boxLabel(row.card.state?.box ?? 1)}
                    </Chip>
                </div>
            {/each}
        {/if}
        <div class="problem-actions">
            <Button
                variant="primary"
                href={rows.length > 0 ? resolve("/stats/problem") : undefined}
                disabled={rows.length === 0}
            >
                {UI.problemCardsPractice}
            </Button>
        </div>
    </Card>
</section>

<style lang="postcss">
    section {
        margin-bottom: 1.5rem;
    }

    .problem-row {
        display: grid;
        grid-template-columns: minmax(6rem, 0.9fr) minmax(5rem, 1fr) minmax(5rem, 1fr) auto auto;
        align-items: center;
        gap: 0.6rem 1rem;

        padding: 0.55rem 0;

        border-top: 1px solid var(--border);

        font-size: var(--fs-3);

        &:first-child {
            border-top: none;
        }
    }

    .deck-link {
        min-width: 0;

        text-decoration: none;

        &:focus-visible {
            outline: 2px solid var(--focus-ring);
            outline-offset: 2px;
        }

        & :global(.chip) {
            display: inline-block;
            max-width: 100%;

            overflow: hidden;
            text-overflow: ellipsis;
        }

        &:hover :global(.chip) {
            border-color: var(--chip-folder-fg);
            color: var(--chip-folder-fg);
        }
    }

    .prompt {
        min-width: 0;

        overflow-wrap: anywhere;

        font-weight: 600;
    }

    .answer {
        min-width: 0;

        overflow-wrap: anywhere;

        color: var(--text-muted);
    }

    .problem-actions {
        display: flex;
        justify-content: flex-end;

        margin-top: 1rem;
    }

    @media (max-width: 540px) {
        .problem-row {
            grid-template-columns: minmax(0, 1fr) auto auto;
            row-gap: 0.45rem;
        }

        .deck-link,
        .answer {
            grid-column: 1 / -1;
        }
    }
</style>
