<script lang="ts">
    import { resolve } from "$app/paths";
    import { route, type RouteKind } from "#components/model/route.svelte";
    import { decks } from "#components/model/decks.svelte";
    import { sets } from "#components/model/sets.svelte";
    import { folderLabel } from "#components/model/deckView";
    import { specialFolderKeyOf } from "#components/model/folderMembers";
    import { UI } from "#messages/locale.svelte";

    const formatSlug = (slug: string) =>
        slug
            .split(/[-_]+/)
            .filter(Boolean)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");

    let deck = $derived(route.deckSlug ? decks.load(route.deckSlug) : null);
    let deckName = $derived(deck?.name || formatSlug(route.deckSlug) || UI.deck);

    // Set pages carry their own trail: Sets / {set name} (§ the sets plan).
    let setName = $derived(sets.load(route.setSlug)?.name ?? "");

    // Folder crumb is only known once the deck is loaded (user decks load
    // client-side, so it stays empty during SSR for uploaded decks).
    let deckFolder = $derived(deck ? folderLabel(deck.folders) : "");

    // Special-section pages (/sfolder/[key]): the localized heading is
    // the position; unknown keys (the page's empty state) have none.
    let specialTitle = $derived.by(() => {
        if (route.kind !== "specialFolder") return "";
        switch (specialFolderKeyOf(route.specialFolderKey)) {
            case "drafts":
                return UI.draftsHeading;
            case "archive":
                return UI.archiveHeading;
            default:
                return "";
        }
    });

    // Section crumb per deck sub-page kind (reactive: follows the locale).
    const SECTION_LABELS = $derived<Partial<Record<RouteKind, string>>>({
        cram: UI.sectionCram,
        overview: UI.sectionOverview,
        setCram: UI.sectionCram,
        setOverview: UI.sectionOverview,
        export: UI.sectionExport,
        edit: UI.edit,
        print: UI.print,
    });
    let sectionLabel = $derived(SECTION_LABELS[route.kind]);

    // Mobile app bar (≤700px): the current position next to the back
    // button replaces the breadcrumb path.
    let mobileTitle = $derived.by(() => {
        switch (route.kind) {
            case "deck":
            case "draft":
                return deckName;
            case "folder":
                return route.folderName;
            case "specialFolder":
                return specialTitle;
            case "cram":
            case "overview":
            case "export":
            case "edit":
            case "print":
                return sectionLabel ? `${deckName} · ${sectionLabel}` : deckName;
            case "set":
                return setName;
            case "setOverview":
            case "setCram":
                return sectionLabel ? `${setName} · ${sectionLabel}` : setName;
            case "docs":
                return UI.docsCardTitle;
            case "account":
                return UI.accountTitle;
            case "rename":
                return UI.renameTitle;
            case "manage":
                return UI.manageTitle;
            case "stats":
                return UI.statsHeading;
            case "statsProblem":
                return UI.problemSessionTitle;
            default:
                return "";
        }
    });
</script>

<nav class="breadcrumbs" aria-label={UI.breadcrumbsAria}>
    <ol>
        <li>
            {#if route.isDeckSubPage || route.isSetSubPage || route.kind === "folder" || route.kind === "specialFolder"}
                <a href={resolve("/")}>~</a>
            {:else}
                <span aria-current="page">~</span>
            {/if}
        </li>

        {#if route.isDeckSubPage && deckFolder}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span class="breadcrumb-folder">{deckFolder}</span>
            </li>
        {/if}

        {#if route.kind === "deck" || route.kind === "draft"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{deckName}</span>
            </li>
        {:else if route.isDeckSubPage && sectionLabel}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <a href={resolve("/(deck)/deck/[slug]", { slug: route.deckSlug })}>{deckName}</a>
            </li>
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{sectionLabel}</span>
            </li>
        {:else if route.kind === "set"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span class="breadcrumb-folder">{UI.setsHeading}</span>
            </li>
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{setName}</span>
            </li>
        {:else if route.isSetSubPage}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span class="breadcrumb-folder">{UI.setsHeading}</span>
            </li>
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <a href={resolve("/sets/[slug]", { slug: route.setSlug })}>{setName}</a>
            </li>
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{sectionLabel}</span>
            </li>
        {:else if route.kind === "folder"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{route.folderName}</span>
            </li>
        {:else if route.kind === "specialFolder" && specialTitle}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{specialTitle}</span>
            </li>
        {:else if route.kind === "docs"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{UI.docsCardTitle}</span>
            </li>
        {:else if route.kind === "account"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{UI.accountTitle}</span>
            </li>
        {:else if route.kind === "rename"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{UI.renameTitle}</span>
            </li>
        {:else if route.kind === "manage"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{UI.manageTitle}</span>
            </li>
        {:else if route.kind === "stats"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{UI.statsHeading}</span>
            </li>
        {:else if route.kind === "statsProblem"}
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <a href={resolve("/stats")}>{UI.statsHeading}</a>
            </li>
            <li>
                <span class="separator" aria-hidden="true">/</span>
                <span aria-current="page">{UI.problemSessionTitle}</span>
            </li>
        {/if}
    </ol>
</nav>

{#if mobileTitle}
    <span class="mobile-title">{mobileTitle}</span>
{/if}

<style lang="postcss">
    .breadcrumbs {
        flex: 1;
        min-width: 0;

        color: var(--text-muted);
        font-size: var(--fs-3);

        & ol {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.45rem;

            margin: 0;
            padding: 0;
            list-style: none;
        }

        & li {
            display: inline-flex;
            align-items: center;
            gap: 0.45rem;

            min-width: 0;
        }

        & a {
            color: var(--text-muted);
            text-decoration: none;
            transition: color var(--transition-fast);
        }
    }

    .breadcrumbs a:hover {
        color: var(--primary);
    }

    .breadcrumbs [aria-current="page"] {
        color: var(--text);
        font-weight: 600;
        overflow-wrap: anywhere;
    }

    .breadcrumbs .breadcrumb-folder {
        color: var(--text-muted);
        font-weight: 500;
        overflow-wrap: anywhere;
    }

    .breadcrumbs .separator {
        color: var(--border-strong);
        user-select: none;
    }

    /* Current position shown next to the back button on mobile. */
    .mobile-title {
        display: none;
        flex: 1;
        min-width: 0;

        overflow: hidden;
        color: var(--text);
        font-size: var(--fs-5);
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* Mobile app bar: the breadcrumb path wraps and would make the
       header too tall — the back button + title take over. */
    @media (max-width: 700px) {
        .breadcrumbs {
            display: none;
        }

        .mobile-title {
            display: block;
        }
    }
</style>
