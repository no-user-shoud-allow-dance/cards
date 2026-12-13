<script lang="ts">
    import { onMount } from "svelte";
    import { goto } from "$app/navigation";
    import { resolve } from "$app/paths";
    import { Page, ReadyGate, route, sets } from "#components";
    import type { RouteKind } from "#components";
    import { UI } from "#messages/locale.svelte";

    let { data, children } = $props();

    // Sets and their member decks live only in this browser. Wait for
    // both before rendering, so no "Set nicht gefunden." flash appears.
    let ready = $state(false);

    onMount(() => {
        sets.init().then(() => {
            ready = true;
        });
    });

    // Guard once for the whole group: the set page and both study pages
    // need an existing set.
    const entry = $derived(ready ? sets.load(data.slug) : null);
    const setMissing = $derived(entry === null);

    // Study pages need cards to study: an empty set (no members, or
    // members without cards) bounces back to the set page, which
    // prompts to add decks. The derived flips with the route kind, so
    // the redirect fires exactly once per visit.
    const STUDY_KINDS: ReadonlySet<RouteKind> = new Set(["setOverview", "setCram"]);
    const studyEmpty = $derived(
        entry !== null && entry.cards.length === 0 && STUDY_KINDS.has(route.kind)
    );

    $effect(() => {
        if (studyEmpty) void goto(resolve("/sets/[slug]", { slug: data.slug }));
    });
</script>

<ReadyGate bind:ready>
    {#if setMissing}
        <Page>
            <p>{UI.setNotFound}</p>
        </Page>
    {:else if studyEmpty}
        <!-- Redirecting (see the effect above) — render nothing in
             between, so no empty study session flashes. -->
    {:else}
        {@render children()}
    {/if}
</ReadyGate>
