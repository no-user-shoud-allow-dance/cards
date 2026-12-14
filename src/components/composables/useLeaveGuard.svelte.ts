import { beforeNavigate, goto } from "$app/navigation";
import type { BeforeNavigate } from "$app/navigation";
import { LeaveGuard } from "#components/composables/leaveGuard";

/**
 * The editor's leave guard (plan #41): leaving with unsaved changes asks
 * first — in-app navigation is parked behind the app's own confirm dialog,
 * tab close / external navigation arms the browser's native `beforeunload`
 * prompt. The page renders its `Dialog` inside `{#if guard.open}`; stay is
 * the default („Weiter bearbeiten").
 *
 * @param isDirty - reads the page's dirty state
 * (`initialized && raw !== loadedRaw`) — called lazily, at navigation time.
 */
export function useLeaveGuard(isDirty: () => boolean) {
    const guard = new LeaveGuard(isDirty);
    let open = $state(false);

    function syncOpen(): void {
        open = guard.open;
    }

    function requestLeave(navigation: BeforeNavigate): void {
        guard.requestLeave(navigation);
        syncOpen();
    }

    /** „Verwerfen und verlassen": replay the parked navigation. */
    function confirmLeave(): void {
        const parked = guard.confirmLeave();
        if (parked !== null) {
            // The parked URL comes from navigation.to.url — already a full
            // URL; resolve() maps route ids, not URLs, and would fail here.
            // eslint-disable-next-line svelte/no-navigation-without-resolve
            void goto(parked);
        }
        syncOpen();
    }

    /** „Weiter bearbeiten": close the dialog, keep editing. */
    function stay(): void {
        guard.stay();
        syncOpen();
    }

    // One $effect owns both registrations: SvelteKit's beforeNavigate hooks
    // in through a child effect that dies with this one, and the
    // beforeunload listener is removed in the cleanup — no listener leaks
    // when the page unmounts.
    $effect(() => {
        beforeNavigate(requestLeave);
        const onBeforeUnload = (event: BeforeUnloadEvent): void => {
            guard.onBeforeUnload(event);
        };
        window.addEventListener("beforeunload", onBeforeUnload);
        return () => window.removeEventListener("beforeunload", onBeforeUnload);
    });

    return {
        /** The confirm dialog is open. */
        get open() {
            return open;
        },
        confirmLeave,
        stay,
    };
}

export type LeaveGuardModel = ReturnType<typeof useLeaveGuard>;
