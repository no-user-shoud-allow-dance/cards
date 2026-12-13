<script lang="ts">
    import { onMount } from "svelte";
    import { toastStore } from "#lib/state/toasts.svelte";
    import { settingsStore } from "#lib/state/settings.svelte";
    import { detectImpersistentStorage } from "#lib/storage/impersistent";
    import { UI } from "#messages/locale.svelte";

    function persistDismiss(): void {
        void settingsStore.setImpersistentToastDismissed(true);
    }

    onMount(() => {
        void settingsStore.init().then(() => {
            if (settingsStore.impersistentToastDismissed) return;

            detectImpersistentStorage().then((detected) => {
                if (!detected) return;
                toastStore.show(UI.impersistentToastText, "warning", 0, {
                    title: UI.impersistentToastTitle,
                    onDismiss: persistDismiss,
                });
            });
        });
    });
</script>

<!-- Logic-only component: renders nothing. The toast is displayed by ToastHost. -->
