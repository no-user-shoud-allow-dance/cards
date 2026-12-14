import { describe, expect, test } from "bun:test";
import { LeaveGuard, type GuardedNavigation } from "#components/composables/leaveGuard";

/** A minimal GuardedNavigation with a cancel spy. */
function navigation(url: string, willUnload = false) {
    let cancelled = false;
    const nav: GuardedNavigation = {
        to: { url: new URL(url) },
        willUnload,
        cancel: () => {
            cancelled = true;
        },
    };
    return { nav, wasCancelled: () => cancelled };
}

/** A minimal GuardedNavigation without a target (SvelteKit's tab-close „leave"). */
function targetlessNavigation(willUnload = false) {
    let cancelled = false;
    const nav: GuardedNavigation = {
        to: null,
        willUnload,
        cancel: () => {
            cancelled = true;
        },
    };
    return { nav, wasCancelled: () => cancelled };
}

/** A minimal BeforeUnloadEvent spy: tracks preventDefault and returnValue. */
function unloadEvent() {
    let prevented = false;
    const event = {
        preventDefault: () => {
            prevented = true;
        },
        returnValue: undefined as string | undefined,
    };
    return { event, wasPrevented: () => prevented };
}

describe("LeaveGuard", () => {
    test("a clean navigation passes: no cancel, no park, no dialog", () => {
        const guard = new LeaveGuard(() => false);
        const { nav, wasCancelled } = navigation("https://example.test/deck/a");

        guard.requestLeave(nav);

        expect(wasCancelled()).toBe(false);
        expect(guard.open).toBe(false);
        expect(guard.parkedUrl).toBe(null);
    });

    test("a dirty in-app navigation is parked, cancelled and opens the dialog", () => {
        const guard = new LeaveGuard(() => true);
        const { nav, wasCancelled } = navigation("https://example.test/deck/a");

        guard.requestLeave(nav);

        expect(wasCancelled()).toBe(true);
        expect(guard.open).toBe(true);
        expect(guard.parkedUrl?.href).toBe("https://example.test/deck/a");
    });

    test("confirm replays the parked URL once — the replay passes, later dirty navigations park again", () => {
        const guard = new LeaveGuard(() => true);
        guard.requestLeave(navigation("https://example.test/deck/a").nav);

        const parked = guard.confirmLeave();
        expect(parked?.href).toBe("https://example.test/deck/a");
        expect(guard.open).toBe(false);

        // The replayed navigation (the goto) passes without cancelling.
        const replay = navigation("https://example.test/deck/a");
        guard.requestLeave(replay.nav);
        expect(replay.wasCancelled()).toBe(false);
        expect(guard.open).toBe(false);

        // The one-shot flag is consumed: a new dirty navigation parks again.
        const next = navigation("https://example.test/stats");
        guard.requestLeave(next.nav);
        expect(next.wasCancelled()).toBe(true);
        expect(guard.open).toBe(true);
    });

    test("stay closes the dialog without arming the replay", () => {
        const guard = new LeaveGuard(() => true);
        guard.requestLeave(navigation("https://example.test/deck/a").nav);

        guard.stay();
        expect(guard.open).toBe(false);

        // No re-entry flag: the next dirty navigation parks again.
        const next = navigation("https://example.test/stats");
        guard.requestLeave(next.nav);
        expect(next.wasCancelled()).toBe(true);
    });

    test("a second navigation while the dialog is open replaces the parked target", () => {
        const guard = new LeaveGuard(() => true);
        guard.requestLeave(navigation("https://example.test/deck/a").nav);
        guard.requestLeave(navigation("https://example.test/stats").nav);

        expect(guard.parkedUrl?.href).toBe("https://example.test/stats");
        expect(guard.confirmLeave()?.href).toBe("https://example.test/stats");
    });

    test("unloading navigations pass — the native beforeunload prompt owns them", () => {
        const guard = new LeaveGuard(() => true);
        const { nav, wasCancelled } = navigation("https://external.test/", true);

        guard.requestLeave(nav);

        expect(wasCancelled()).toBe(false);
        expect(guard.open).toBe(false);
        expect(guard.parkedUrl).toBe(null);
    });

    test("a navigation without a target passes — there is nothing to park", () => {
        const guard = new LeaveGuard(() => true);
        const { nav, wasCancelled } = targetlessNavigation();

        guard.requestLeave(nav);

        expect(wasCancelled()).toBe(false);
        expect(guard.open).toBe(false);
        expect(guard.parkedUrl).toBe(null);
    });

    test("confirm without a parked navigation is a no-op", () => {
        const guard = new LeaveGuard(() => true);

        expect(guard.confirmLeave()).toBe(null);
    });

    test("beforeunload arms the native prompt only while dirty", () => {
        let dirty = false;
        const guard = new LeaveGuard(() => dirty);
        const clean = unloadEvent();

        guard.onBeforeUnload(clean.event);
        expect(clean.wasPrevented()).toBe(false);
        expect(clean.event.returnValue).toBe(undefined);

        dirty = true;
        const armed = unloadEvent();
        guard.onBeforeUnload(armed.event);
        expect(armed.wasPrevented()).toBe(true);
        expect(armed.event.returnValue).toBe("");
    });
});
