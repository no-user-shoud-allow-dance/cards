<script lang="ts">
    import { resolve } from "$app/paths";
    import { Button, Page, PageHeader } from "#components";
    import { UI } from "#messages/locale.svelte";
    import { canonicalUrl } from "#messages/seo";

    // P2: the offline page points the user back to the decks — all
    // learning data lives locally, nothing to fetch.
</script>

<svelte:head>
    <title>Offline – NSC</title>
    <link rel="canonical" href={canonicalUrl("/offline")} />
    <meta property="og:url" content={canonicalUrl("/offline")} />
</svelte:head>

<Page>
    <PageHeader title={UI.offlineTitle} subtitle={UI.offlineText} compact />

    <Button variant="primary" href={resolve("/")}>{UI.toHome}</Button>
</Page>
