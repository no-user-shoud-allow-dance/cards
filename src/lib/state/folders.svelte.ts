import {
    createFoldersRepository,
    type FolderState,
    type FoldersRepository,
} from "#lib/repositories/foldersRepository";

/**
 * Persistent section-expansion state ("name" + "opened" under
 * kk-folders): the home page's folder/drafts/archive sections and the
 * set page's deck sections. Thin store mirroring the folders
 * repository — the record lives in the repository, this store only
 * makes it reactive. Unknown names read closed by default.
 */
class FoldersStore {
    list = $state<FolderState[]>([]);
    #repo: FoldersRepository | null = null;
    #ready: Promise<void> | null = null;

    async init(): Promise<void> {
        this.#ready ??= this.#load();
        return this.#ready;
    }

    async #load(): Promise<void> {
        this.#repo = await createFoldersRepository();
        this.list = await this.#repo.get();
    }

    /**
     * Whether a folder section is expanded (reactive inside a
     * $derived/$effect). Unknown folders read as closed — the default
     * "opened: false" for new folders.
     */
    openedOf(name: string): boolean {
        return this.list.find((f) => f.name === name)?.opened ?? false;
    }

    /** Flips one folder section's expansion and persists it. */
    async toggle(name: string): Promise<void> {
        await this.init();
        const current = this.list.find((f) => f.name === name);
        const next = current
            ? this.list.map((f) => (f.name === name ? { ...f, opened: !f.opened } : f))
            : [...this.list, { name, opened: true }];
        await this.#write(next);
    }

    /**
     * Migrates the expansion entry when a folder is renamed. Merging
     * onto an existing folder keeps the target's own entry (the
     * source's dies — the same rule the deck moves follow).
     */
    async rename(oldName: string, next: string): Promise<void> {
        await this.init();
        const merged = this.list.some((f) => f.name === next);
        await this.#write(
            merged
                ? this.list.filter((f) => f.name !== oldName)
                : this.list.map((f) => (f.name === oldName ? { ...f, name: next } : f))
        );
    }

    /** Drops the expansion entry when a folder is deleted. */
    async remove(name: string): Promise<void> {
        await this.init();
        await this.#write(this.list.filter((f) => f.name !== name));
    }

    /** Deletes the persisted record and resets to the empty list. */
    async clear(): Promise<void> {
        await this.init();
        await this.#repo?.remove();
        this.list = [];
    }

    /** Writes the next states into the store and the repository. */
    async #write(states: FolderState[]): Promise<void> {
        this.list = states;
        await this.#repo?.put(states);
    }
}

export const foldersStore = new FoldersStore();
