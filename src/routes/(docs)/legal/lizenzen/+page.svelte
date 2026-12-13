<script lang="ts">
    import { PageHeader } from "#components";
    import { canonicalUrl } from "#messages/seo";

    // Imported as mdsvex components, not copied as raw text: the page always
    // renders the current LICENSE.md / CREDITS.md from the repo root.
    import License from "../../../../../LICENSE.md";
    import Credits from "../../../../../CREDITS.md";
</script>

<svelte:head>
    <title>Lizenzen – NSC</title>
    <meta
        name="description"
        content="Die Lizenz von NSC selbst und die Lizenzen eingebundener Drittanbieter-Bibliotheken."
    />
    <link rel="canonical" href={canonicalUrl("/legal/lizenzen")} />
    <meta property="og:url" content={canonicalUrl("/legal/lizenzen")} />
</svelte:head>

<PageHeader
    title="Lizenzen"
    subtitle="Die Lizenz von NSC selbst und die Lizenzen eingebundener Drittanbieter-Bibliotheken."
/>

<!-- docs-content reuses the global markdown typography from app.pcss, the
     same class the /docs chapters use for their mdsvex content. -->
<div class="docs-content">
    <License />
    <hr />
    <Credits />
</div>

<style lang="postcss">
    :global(pre),
    :global(code) {
        word-wrap: break-word;
        white-space: break-spaces;
        text-wrap: wrap;
    }
</style>
