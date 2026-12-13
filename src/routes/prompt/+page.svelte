<script lang="ts">
    import { Button, Card, Page, PageHeader } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    // The textarea starts as the locale's prompt template. It stays
    // editable so the user can fill in topic, count and languages
    // before copying it into an AI chat; switching the UI language
    // does not reset what the user already edited.
    let prompt = $state(UI.promptText);

    let copied = $state(false);
    let copyFailed = $state(false);

    // Copy feedback follows ShareLinkCard: the button swaps to
    // "Kopiert ✓" for 2 s; a rejected clipboard shows the
    // manual-copy note (the textarea stays selectable either way).
    async function copy(): Promise<void> {
        try {
            await navigator.clipboard.writeText(prompt);
            copied = true;
            copyFailed = false;
            setTimeout(() => {
                copied = false;
            }, 2000);
        } catch {
            copied = false;
            copyFailed = true;
        }
    }
</script>

<svelte:head>
    <title>{UI.promptHeading} – NSC</title>
    <meta name="description" content={UI.promptSubtitle} />
    <link rel="canonical" href={canonicalUrl("/prompt")} />
    <meta property="og:url" content={canonicalUrl("/prompt")} />
</svelte:head>

<Page>
    <PageHeader title={UI.promptHeading} subtitle={UI.promptSubtitle} compact />

    <Card padding="lg">
        <p class="hint">{UI.promptHint}</p>
        <textarea
            class="prompt-area"
            aria-label={UI.promptAriaLabel}
            spellcheck="false"
            bind:value={prompt}></textarea>
        <div class="actions">
            <Button variant="primary" onclick={copy}>
                {copied ? UI.copiedMark : UI.promptCopy}
            </Button>
        </div>
        {#if copyFailed}
            <p class="copy-note">{UI.copyFailedToast}</p>
        {/if}
    </Card>
</Page>

<style lang="postcss">
    .hint {
        margin: 0 0 1rem;

        color: var(--text-muted);
        font-size: var(--fs-3);
        line-height: 1.6;
    }

    .prompt-area {
        width: 100%;
        min-height: 24rem;
        margin: 0 0 1rem;
        padding: 0.75rem 0.9rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface-soft);
        color: var(--text);

        font-family: var(--family-mono);
        font-size: var(--fs-3);
        line-height: 1.55;

        resize: vertical;

        &:focus {
            border-color: var(--primary);
            outline: 2px solid var(--focus-ring);
        }
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
    }

    .copy-note {
        margin: 0.75rem 0 0;

        color: var(--danger-text);
        font-size: var(--fs-3);
        line-height: 1.5;
    }

    @media (max-width: 540px) {
        .prompt-area {
            min-height: 16rem;
        }
    }
</style>
