<script lang="ts">
    import { resolve } from "$app/paths";
    import { UI } from "#messages/locale.svelte";
</script>

<footer class="app-footer">
    <nav class="footer-nav" aria-label={UI.footerLegalAria}>
        <a href={resolve("/(docs)/docs")}>{UI.docsCardTitle}</a>
        <span class="separator" aria-hidden="true">·</span>
        <a href={resolve("/(docs)/legal/impressum")}>{UI.footerImprint}</a>
        <span class="separator" aria-hidden="true">·</span>
        <a href={resolve("/(docs)/legal/datenschutz")}>{UI.footerPrivacy}</a>
        <span class="separator" aria-hidden="true">·</span>
        <a href={resolve("/(docs)/legal/lizenzen")}>{UI.footerLicenses}</a>
    </nav>
</footer>

<style lang="postcss">
    .app-footer {
        display: flex;
        align-items: center;
        justify-content: center;

        min-height: var(--footer-h);
        padding: 0.75rem 1.5rem;

        border-top: 1px solid var(--border);
        background: var(--surface);
    }

    .footer-nav {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 0.65rem;

        color: var(--text-muted);
        font-size: var(--fs-3);
        font-weight: 500;

        & a {
            color: var(--text-muted);
            text-decoration: none;
            transition: color var(--transition-fast);
        }
    }

    .footer-nav a:hover {
        color: var(--primary);
    }

    .footer-nav .separator {
        color: var(--border-strong);
        user-select: none;
    }
</style>
