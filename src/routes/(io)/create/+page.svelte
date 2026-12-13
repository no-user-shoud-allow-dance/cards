<script lang="ts">
    import { Button, Card, PageHeader, startDraft } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    let busy = $state(false);

    // "Create deck": an empty draft (`Draft-{n}`) in "Drafts", straight
    // into its editor.
    async function create(): Promise<void> {
        busy = true;
        try {
            await startDraft(null);
        } finally {
            busy = false;
        }
    }
</script>

<svelte:head>
    <title>{UI.titleCreate} – NSC</title>
    <meta name="description" content={UI.createSubtitle} />
    <link rel="canonical" href={canonicalUrl("/create")} />
    <meta property="og:url" content={canonicalUrl("/create")} />
</svelte:head>

<PageHeader title={UI.createDeck} subtitle={UI.createSubtitle} />

<Card class="create-card" padding="lg" aria-label={UI.createNewDeck}>
    <p class="hint">
        {UI.createHint}
    </p>
    <div class="actions">
        <Button variant="primary" onclick={create} {busy} busyLabel={UI.busyCreating}>
            {UI.createNewDeck}
        </Button>
    </div>
</Card>

<style lang="postcss">
    :global(.create-card) {
        margin-bottom: 2rem;
    }

    .hint {
        margin: 0 0 1rem;

        color: var(--text-muted);
        font-size: var(--fs-3);
        line-height: 1.6;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
    }
</style>
