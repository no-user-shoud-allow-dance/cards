<script lang="ts">
    /** ImageIcon — 24px grid, stroke 1.8, round joins, currentColor. */
    let { size = 16 }: { size?: number } = $props();
</script>

<svg
    class="icon"
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
>
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
    <circle cx="8.7" cy="9.4" r="1.35" />
    <path d="M4 16.2l4.6-4.6a1.7 1.7 0 0 1 2.4 0l3.1 3.1 2.2-2.2a1.7 1.7 0 0 1 2.4 0l3.3 3.3" />
</svg>

<style lang="postcss">
    .icon {
        display: block;
    }
</style>
