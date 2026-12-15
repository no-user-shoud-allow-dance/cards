import { dialogStore } from "#lib/state/dialog.svelte";
import { normalizePrechecked } from "#components/model/homeDnd";

/**
 * The open request of the create-set dialog: the picker's prechecked
 * slugs — the deck→deck drop's pair. This is the open-state's shape;
 * `homeDnd.ts` owns its pure normalization.
 */
export interface CreateSetRequest {
    prechecked: string[];
}

/**
 * Session-only open-state of the create-set dialog (#63's D5, the #62
 * form-dialog pattern): one `CreateSetDialog` mounted once on the home
 * page, driven by this state instead of local section state. The
 * »Sets« button opens it empty; a deck→deck drop opens it with the
 * pair prechecked. Runes module — the bun tests live in
 * `tests/components/homeDnd.test.ts`.
 *
 * One modal at a time (D7): opening cancels an active dialogStore
 * dialog, so confirm dialogs never stack below the form. The reverse
 * order cannot arise on the home page (the dialogStore's only use
 * there is the mount-time sample offer), and dialogStore.open()
 * already mutual-excludes its own dialogs.
 */
class CreateSetState {
    /** The open request; null while closed. A fresh object per open. */
    request = $state<CreateSetRequest | null>(null);

    /** Opens the dialog — empty, or with prechecked picker rows. */
    open(prechecked: readonly string[] = []): void {
        if (dialogStore.dialog) dialogStore.cancel();
        this.request = { prechecked: normalizePrechecked(prechecked) };
    }

    /** Closes it — cancel, backdrop, close button, or after a create. */
    close(): void {
        this.request = null;
    }
}

export const createSetDialog = new CreateSetState();
