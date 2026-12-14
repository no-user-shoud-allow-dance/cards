<script lang="ts">
    import { UI } from "#messages/locale.svelte";
    import Button from "#components/shared/ui/Button.svelte";
    import Dialog from "#components/shared/ui/Dialog.svelte";
    import CheckIcon from "#components/icons/CheckIcon.svelte";
    import FolderIcon from "#components/icons/FolderIcon.svelte";
    import PlusIcon from "#components/icons/PlusIcon.svelte";

    interface Props {
        /** Whether the dialog is shown (bindable; Dialog closes itself on Escape/backdrop). */
        open: boolean;
        /** Dialog title; also the prefix of every tile's aria-label. */
        title: string;
        /** Hint line above the grid (e.g. saveDraftBody, folderChooseHint). */
        hint: string;
        /** The selectable folders (decks.simpleFolders). */
        folders: string[];
        /** The deck's current folder — its tile reads as stated, not offered. */
        currentFolder?: string;
        /** Disables every tile while the call site persists. */
        busy?: boolean;
        /** Reports the chosen (or newly typed) folder; persistence stays at the call site. */
        onselect: (folder: string) => void;
    }

    let {
        open = $bindable(false),
        title,
        hint,
        folders,
        currentFolder,
        busy = false,
        onselect,
    }: Props = $props();

    // New-folder naming stays inline in the grid: the tile swaps to an
    // input + confirm (an empty name resolves to the default folder at
    // the call site — core maps "" → FOLDER_DEFAULT).
    let creating = $state(false);
    let newName = $state("");
    let nameInput = $state<HTMLInputElement | null>(null);

    const isCurrent = (folder: string): boolean => folder === currentFolder;

    // Focus the inline input once it appears.
    $effect(() => {
        if (creating) nameInput?.focus();
    });

    // A closed dialog restarts from the plain grid on the next open.
    $effect(() => {
        if (open) return;
        creating = false;
        newName = "";
    });

    function startNew(): void {
        creating = true;
        newName = "";
    }

    function submitNew(event: SubmitEvent): void {
        event.preventDefault();
        onselect(newName.trim());
    }
</script>

<Dialog bind:open {title}>
    <p class="hint">{hint}</p>
    <div class="folder-grid">
        {#each folders as folder (folder)}
            <button
                type="button"
                class="folder-choice"
                class:current={isCurrent(folder)}
                aria-disabled={isCurrent(folder) || undefined}
                aria-label="{title}: {folder}"
                disabled={busy}
                onclick={isCurrent(folder) ? undefined : () => onselect(folder)}
            >
                <FolderIcon size={16} />
                {folder}
            </button>
        {/each}
        {#if creating}
            <form class="folder-new-form" onsubmit={submitNew}>
                <input
                    class="folder-new-input"
                    type="text"
                    bind:this={nameInput}
                    bind:value={newName}
                    aria-label={UI.newFolderName}
                    disabled={busy}
                />
                <Button
                    type="submit"
                    variant="success"
                    aria-label="{title}: {newName.trim()}"
                    disabled={busy}
                >
                    <CheckIcon size={15} />
                </Button>
            </form>
        {:else}
            <button type="button" class="folder-choice new" onclick={startNew} disabled={busy}>
                <PlusIcon size={16} />
                {UI.newFolder}
            </button>
        {/if}
    </div>
</Dialog>

<style lang="postcss">
    .hint {
        margin: 0;
        color: var(--text-muted);
        font-size: var(--fs-4);
    }

    .folder-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 11rem), 1fr));
        gap: 0.5rem;
        margin-top: 0.9rem;
    }

    .folder-choice {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 0.5rem;

        min-height: 2.5rem;
        padding: 0.5rem 0.8rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text);

        font: inherit;
        font-weight: 600;

        overflow-wrap: anywhere;

        cursor: pointer;

        transition:
            border-color var(--transition-fast),
            background var(--transition-fast),
            color var(--transition-fast);

        &:not(:disabled):not(.current):hover {
            border-color: var(--primary);
            background: var(--surface-hover);
        }

        /* The deck's current folder: choosing it is a no-op, so the tile
           reads as stated, not offered — muted, no hover emphasis. */
        &.current {
            color: var(--text-muted);
            cursor: default;
        }

        &.new {
            border-style: dashed;
            color: var(--text-muted);

            &:not(:disabled):hover {
                color: var(--primary);
            }
        }

        &:disabled {
            opacity: 0.6;
            cursor: default;
        }
    }

    .folder-new-form {
        grid-column: 1 / -1;

        display: flex;
        gap: 0.5rem;
    }

    .folder-new-input {
        flex: 1 1 auto;

        padding: 0.55rem 0.65rem;

        border: 1px solid var(--border);
        border-radius: var(--radius-md);

        background: var(--surface);
        color: var(--text);

        font: inherit;

        &:focus {
            border-color: var(--primary);
            outline: 2px solid var(--focus-ring);
        }
    }
</style>
