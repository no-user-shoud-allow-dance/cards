import { createImagesRepository, type ImagesRepository } from "#lib/repositories/imagesRepository";

/**
 * Object-URL resolver for local card images („Lokale Bilder"). The
 * deck markdown references blobs as `kkimg:<hash>`; rendering resolves
 * each hash to a cached object URL (`blob:`) created from the images
 * repository. One place creates and one place revokes those URLs, so
 * no render path ever decodes a blob twice and no URL leaks. Hashes
 * without a blob (synced/shared deck on another device) resolve to
 * null — the renderer shows the alt-text fallback.
 */
class ImagesStore {
    /** False until init resolved — the editor disables uploads without IndexedDB. */
    available = $state(false);
    /** hash → object URL (created lazily by ensure()). */
    urls = $state<Record<string, string>>({});
    #repo: ImagesRepository | null = null;
    #ready: Promise<void> | null = null;
    /** Hashes with an in-flight ensure() so concurrent renders share one load. */
    #pending = new Set<string>();

    async init(): Promise<void> {
        // A failed open (e.g. a blocked v1→v2 IndexedDB upgrade while an
        // old tab still holds the connection) must not poison the cache
        // for the whole session — clear #ready so the next call retries
        // (#24); the error still propagates to this call's caller.
        this.#ready ??= this.#load().catch((error: unknown) => {
            this.#ready = null;
            throw error;
        });
        return this.#ready;
    }

    async #load(): Promise<void> {
        this.#repo = await createImagesRepository();
        this.available = this.#repo.available;
    }

    #repository(): ImagesRepository {
        if (!this.#repo) throw new Error("images store not initialized — call init() first");
        return this.#repo;
    }

    /** Stores an image file and returns its kkimg hash (see the repository). */
    async store(file: Blob): Promise<string> {
        await this.init();
        return this.#repository().store(file);
    }

    /** Cached object URL of a hash, or null while (or when) unresolved. */
    resolve(hash: string): string | null {
        return this.urls[hash] ?? null;
    }

    /**
     * Loads a blob and creates its object URL, cached. Idempotent;
     * a missing blob stays unresolved (null) — the alt-text fallback.
     */
    async ensure(hash: string): Promise<void> {
        await this.init();
        if (this.urls[hash] !== undefined || this.#pending.has(hash)) return;
        this.#pending.add(hash);
        try {
            const blob = await this.#repository().get(hash);
            if (blob !== null) this.urls = { ...this.urls, [hash]: URL.createObjectURL(blob) };
        } catch {
            /* unreadable blob → alt-text fallback, like a missing one */
        } finally {
            this.#pending.delete(hash);
        }
    }

    /**
     * The orphan-GC step: deletes every blob not in `refs` (the deck
     * repository's raw scan), then drops the stale object URLs. A
     * failing sweep never breaks deck loading — it just retries on
     * the next app start.
     */
    async collect(refs: string[]): Promise<void> {
        await this.init();
        if (!this.#repository().available) return;
        try {
            await this.#repository().removeUnused(refs);
        } catch {
            return;
        }
        this.refresh();
    }

    /** Revokes and clears every object URL (re-ensure lazily re-creates them). */
    refresh(): void {
        for (const url of Object.values(this.urls)) URL.revokeObjectURL(url);
        this.urls = {};
    }

    /** Page teardown: revokes all object URLs. */
    dispose(): void {
        this.refresh();
    }
}

export const imagesStore = new ImagesStore();
