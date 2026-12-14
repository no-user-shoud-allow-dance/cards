import { makeSlug, randomSlugSuffix, type Slug } from "#lib/core/deck/identity";
import {
    createSetsRepository,
    type SetRecord,
    type SetsRepository,
} from "#lib/repositories/setsRepository";

/**
 * Persistent set records ("name" + deck-slug list under kk-sets). Set
 * records travel on the device-sync wire (#38 — the bodies carry member
 * content hashes, never the per-device slugs; the merge is
 * last-write-wins by updatedAt); share links stay set-free, and nothing
 * here touches deck content or learning state. Thin store mirroring the
 * sets repository: the record lives in the repository, this store only
 * makes it reactive.
 */

/**
 * A fresh set slug: 16 random hex chars + a random base36 suffix,
 * assembled through core.makeSlug — the same shape as deck slugs, but
 * not derived from content. Retries on a collision with `existing`.
 */
export function newSetSlug(existing: readonly string[]): Slug {
    const bytes = new Uint8Array(8);
    for (;;) {
        crypto.getRandomValues(bytes);
        const hash16 = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
        const slug = makeSlug(hash16, randomSlugSuffix());
        if (!existing.includes(slug)) return slug;
    }
}

class SetsStore {
    list = $state<SetRecord[]>([]);
    #repo: SetsRepository | null = null;
    #ready: Promise<void> | null = null;

    async init(): Promise<void> {
        this.#ready ??= this.#load();
        return this.#ready;
    }

    async #load(): Promise<void> {
        this.#repo = await createSetsRepository();
        this.list = await this.#repo.get();
    }

    /** Insert or replace one record; the list position stays as-is. */
    async upsert(record: SetRecord): Promise<void> {
        await this.init();
        const next = this.list.some((r) => r.slug === record.slug)
            ? this.list.map((r) => (r.slug === record.slug ? record : r))
            : [...this.list, record];
        this.list = next;
        await this.#repo?.put(next);
    }

    /** Deletes one record; member decks and their progress stay untouched. */
    async removeRecord(slug: string): Promise<void> {
        await this.init();
        const next = this.list.filter((r) => r.slug !== slug);
        this.list = next;
        await this.#repo?.put(next);
    }

    /** Deletes the persisted record and resets to the empty list. */
    async clear(): Promise<void> {
        await this.init();
        await this.#repo?.remove();
        this.list = [];
    }
}

export const setsStore = new SetsStore();
