<script lang="ts">
    import { SvelteSet } from "svelte/reactivity";
    import type { HTMLAttributes } from "svelte/elements";
    import type { CardImage } from "#lib/core/deck/document";
    import { kkimgHashOf } from "#lib/core/deck/inline";
    import { imagesStore } from "#lib/state/images.svelte";
    import { UI } from "#messages/locale.svelte";

    // `class` arrives via rest and is merged into the class expression.
    let {
        images,
        variant = "card",
        ...rest
    }: {
        /** Images of one card side, in markdown order. */
        images: CardImage[];
        /** "card" stacks images above the card text, "thumb" is a small inline row. */
        variant?: "card" | "thumb";
    } & HTMLAttributes<HTMLDivElement> = $props();

    // URLs that failed to load — the alt text is shown instead. While an
    // image is still loading, the browser shows the alt attribute.
    let failed = new SvelteSet<string>();

    function markFailed(url: string): void {
        failed.add(url);
    }

    // Local kkimg: refs resolve to cached object URLs; ensure() loads
    // each blob once. A missing blob (deck from another device) stays
    // unresolved and renders the alt-text fallback. The resolve() read
    // makes the effect re-run when a cached URL was dropped (GC
    // refresh), so the blob reloads instead of sticking to the fallback.
    $effect(() => {
        for (const image of images) {
            const hash = kkimgHashOf(image.url);
            if (hash !== null && imagesStore.resolve(hash) === null) {
                void imagesStore.ensure(hash);
            }
        }
    });

    /**
     * The render src of one image: the object URL of a kkimg ref, or
     * the https URL itself; null while a local ref is unresolved.
     */
    function srcOf(image: CardImage): string | null {
        const hash = kkimgHashOf(image.url);
        return hash === null ? image.url : imagesStore.resolve(hash);
    }
</script>

{#if images.length > 0}
    <div {...rest} class={["card-images", rest.class]} class:thumb={variant === "thumb"}>
        {#each images as image, i (i)}
            {@const src = srcOf(image)}
            {#if src === null || failed.has(image.url)}
                <!-- Unresolved kkimg: ref or failed load — the alt fallback. -->
                <span class="image-fallback">{image.alt || UI.imageUnavailable}</span>
            {:else}
                <!-- Real img element — never {@html}; Svelte escapes src/alt. -->
                <img
                    class="card-image"
                    {src}
                    alt={image.alt}
                    loading="lazy"
                    onerror={() => markFailed(image.url)}
                />
            {/if}
        {/each}
    </div>
{/if}

<style lang="postcss">
    .card-images {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.6rem;

        max-width: 100%;
    }

    .card-image {
        display: block;

        max-width: 100%;
        /* Capped so one image plus the card text still fit the card
           without scrolling (one image per side is enforced at parse). */
        max-height: clamp(140px, 28dvh, 260px);

        border: 1px solid var(--border);
        border-radius: var(--radius-lg);

        background: var(--surface-soft);

        object-fit: contain;
    }

    .image-fallback {
        max-width: 100%;

        color: var(--text-muted);
        font-size: var(--fs-3);
        line-height: 1.5;
        overflow-wrap: anywhere;
    }

    /* Thumbnails for compact contexts (card list, editor rows). */
    .card-images.thumb {
        flex-direction: row;
        flex-wrap: wrap;
        gap: 0.4rem;
    }

    .thumb .card-image {
        max-width: 4.5rem;
        max-height: 3.2rem;

        border-radius: var(--radius-md);
    }

    .thumb .image-fallback {
        font-size: var(--fs-2);
    }
</style>
