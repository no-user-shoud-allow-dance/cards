/**
 * The pure leave-guard state machine (plan #41). Plain TypeScript on purpose:
 * like `src/components/model/sourceFieldDom.ts`, it runs under `bun test`,
 * while the runes composable (`useLeaveGuard.svelte.ts`) wires it to
 * `beforeNavigate` / `beforeunload` and the confirm dialog.
 */

/** The navigation shape the guard intercepts — `BeforeNavigate`, trimmed to what it uses. */
export interface GuardedNavigation {
    /**
     * The navigation's destination — `null` when the navigation has no
     * target (SvelteKit's tab-close „leave" navigation).
     */
    readonly to: { readonly url: URL } | null;
    /** True when the navigation unloads the document (tab close, external link). */
    readonly willUnload: boolean;
    /** Prevents the navigation from completing. */
    cancel(): void;
}

/** The `beforeunload` event shape the guard arms — structural, so tests need no DOM. */
export interface PreventableUnloadEvent {
    preventDefault(): void;
    returnValue: unknown;
}

/**
 * In-app navigation parks behind the confirm dialog; unloading navigation
 * (tab close, external links) is left to the native `beforeunload` prompt;
 * confirm replays the parked URL behind a one-shot re-entry flag; stay just
 * closes the dialog.
 */
export class LeaveGuard {
    private showing = false;
    private parked: URL | null = null;
    private reentry = false;

    constructor(private readonly isDirty: () => boolean) {}

    /** The confirm dialog is open. */
    get open(): boolean {
        return this.showing;
    }

    /** The parked navigation's URL while the dialog is open. */
    get parkedUrl(): URL | null {
        return this.parked;
    }

    /**
     * The `beforeNavigate` hook. Clean navigations pass; a dirty in-app
     * navigation is parked and cancelled; an armed re-entry flag lets exactly
     * one navigation pass (the confirm's replay) and disarms.
     */
    requestLeave(navigation: GuardedNavigation): void {
        if (this.reentry) {
            this.reentry = false;
            return;
        }
        if (navigation.willUnload || !this.isDirty()) return;
        const url = navigation.to?.url;
        if (url === undefined) return;
        this.parked = url;
        this.showing = true;
        navigation.cancel();
    }

    /**
     * „Verwerfen und verlassen": close the dialog, arm the re-entry flag and
     * hand the parked URL back for its `goto` replay — `null` when nothing
     * is parked.
     */
    confirmLeave(): URL | null {
        if (this.parked === null) return null;
        const parked = this.parked;
        this.parked = null;
        this.showing = false;
        this.reentry = true;
        return parked;
    }

    /** „Weiter bearbeiten": close the dialog, keep editing — nothing else. */
    stay(): void {
        this.showing = false;
    }

    /**
     * The `beforeunload` hook: the browser's native prompt, armed only while
     * dirty.
     */
    onBeforeUnload(event: PreventableUnloadEvent): void {
        if (!this.isDirty()) return;
        event.preventDefault();
        event.returnValue = "";
    }
}
