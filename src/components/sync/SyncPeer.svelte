<script lang="ts">
    import { syncStore } from "#lib/sync/store.svelte";
    import { hostSync, joinSync, teardownSync } from "#lib/sync/peer";
    import { toastStore } from "#lib/state/toasts.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import TextInput from "#components/shared/ui/TextInput.svelte";
    import QrCode from "#components/sharing/QrCode.svelte";
    import QrScanner from "#components/sharing/QrScanner.svelte";
    import { UI } from "#messages/locale.svelte";

    let hostPeerId = $state("");

    // Toast once when a connection is established.
    let wasConnected = $state(false);
    $effect(() => {
        if (syncStore.status === "connected" && !wasConnected) {
            toastStore.success(UI.syncConnectedToast);
        }
        wasConnected = syncStore.status === "connected";
    });

    // The peer's lifetime is this card's mounted lifetime × page
    // visibility (#39): pagehide (tab close), visibilitychange → hidden
    // (backgrounding — hidden, not bare blur, so desktop dual-window
    // hosting survives focus switches) and the unmount cleanup all run
    // the one guarded teardown in peer.ts. Silent by design: navigating
    // away is a normal act, no toast.
    $effect(() => {
        const teardownOnPageHide = (): void => teardownSync();
        const teardownWhenHidden = (): void => {
            if (document.visibilityState === "hidden") teardownSync();
        };
        window.addEventListener("pagehide", teardownOnPageHide);
        document.addEventListener("visibilitychange", teardownWhenHidden);
        return () => {
            window.removeEventListener("pagehide", teardownOnPageHide);
            document.removeEventListener("visibilitychange", teardownWhenHidden);
            teardownSync();
        };
    });

    const busy = $derived(
        syncStore.status === "hosting" ||
            syncStore.status === "connecting" ||
            syncStore.status === "connected"
    );

    const statusText = $derived(
        syncStore.status === "hosting"
            ? UI.syncHostOpen
            : syncStore.status === "connecting"
              ? UI.syncConnecting
              : syncStore.status === "connected"
                ? UI.syncRunning
                : null
    );

    function handleJoin(): void {
        joinSync(hostPeerId);
    }

    // Friendly bye when the user disconnects manually (the log buffer is
    // cleared by destroyPeer, so the bye line is added afterwards).
    function handleDisconnect(): void {
        syncStore.destroyPeer();
        syncStore.addLog(UI.syncByeLog);
        toastStore.success(UI.syncByeToast);
    }

    function handleScan(value: string): void {
        hostPeerId = value.trim();
    }
</script>

<div class="sync-peer">
    <p class="sync-note">
        {UI.syncNote}
    </p>

    {#if syncStore.status === "hosting" && syncStore.peerId}
        <p class="host-label">
            {UI.syncHostLabel}
        </p>
        <div class="host-body">
            <QrCode value={syncStore.peerId} size={160} />
            <code class="peer-id">{syncStore.peerId}</code>
        </div>
        <p class="host-hint">
            {UI.syncHostScopeHint}
        </p>
    {/if}

    {#if statusText}
        <p class="status" class:connected={syncStore.status === "connected"}>
            {statusText}
        </p>
    {/if}

    {#if syncStore.error}
        <p class="error" role="alert">{syncStore.error}</p>
    {/if}

    {#if !busy}
        <div class="actions">
            <Button variant="primary" onclick={hostSync}>{UI.openHostAction}</Button>
        </div>
        <div class="join">
            <TextInput
                label={UI.peerIdLabel}
                id="sync-host-peer-id"
                bind:value={hostPeerId}
                placeholder="nsc-…"
            />
            <Button variant="secondary" onclick={handleJoin} disabled={!hostPeerId.trim()}>
                {UI.connectAction}
            </Button>
            <QrScanner onScan={handleScan} />
        </div>
    {:else}
        <div class="actions">
            <Button variant="secondary" onclick={handleDisconnect}>{UI.disconnectAction}</Button>
        </div>
    {/if}

    {#if syncStore.logs.length > 0}
        <textarea
            class="sync-log"
            rows="6"
            readonly
            value={syncStore.logs.join("\n")}
            aria-label={UI.syncLogAria}
            spellcheck="false"></textarea>
    {/if}
</div>

<style lang="postcss">
    .sync-peer {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
    }

    .sync-note {
        margin: 0;

        color: var(--text-muted);
        font-size: var(--fs-3);
        line-height: 1.6;
    }

    .host-label {
        margin: 0;

        font-size: var(--fs-3);
        font-weight: 600;
    }

    .host-body {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 1rem;
    }

    /* The room's lifetime is page-scoped (#39) — say so, or the silent
       teardown reads as a bug. */
    .host-hint {
        margin: 0;

        color: var(--text-muted);
        font-size: var(--fs-2);
        line-height: 1.5;
    }

    .peer-id {
        flex: 1;
        min-width: 12rem;

        padding: 0.3rem 0.55rem;

        border-radius: var(--radius-md);
        background: var(--surface);

        font-size: var(--fs-2);
        overflow-wrap: anywhere;
    }

    .status {
        margin: 0;

        color: var(--text-muted);
        font-size: 0.88rem;

        &.connected {
            color: var(--success-text);
            font-weight: 600;
        }
    }

    .error {
        margin: 0;

        color: var(--danger-text);
        font-size: var(--fs-3);
        line-height: 1.5;
    }

    .actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
    }

    .join {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-end;
        gap: 0.6rem;

        & :global(.text-input) {
            flex: 1;
            min-width: min(100%, 14rem);
        }
    }

    /* Readonly protocol of the sync session (same lines as the console). */
    .sync-log {
        width: 100%;
        padding: 0.5rem 0.65rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface-soft);
        color: var(--text-muted);

        font-family: var(--family-mono);
        font-size: var(--fs-2);
        line-height: 1.5;

        resize: vertical;
    }
</style>
