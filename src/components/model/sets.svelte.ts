import {
    blocksSetMembership,
    FOLDER_DEFAULT,
    firstSimpleFolder,
    parseDeckTitle,
    type DeckTitle,
    type Slug,
} from "#lib/core/deck/identity";
import type { DeckType } from "#lib/core/deck/document";
import type { CardId } from "#lib/core/deck/ids";
import { BOX_COUNT } from "#lib/core/learning/leitner";
import { nowEpochMs } from "#lib/core/primitives";
import { newSetSlug, setsStore } from "#lib/state/sets.svelte";
import { learningStore } from "#lib/state/learning.svelte";
import type { SetRecord } from "#lib/repositories/setsRepository";
import { decks } from "#components/model/decks.svelte";
import { boxOfCard } from "#components/model/display";
import type { Deck, LoadedDeck } from "#components/model/deckView";
import {
    compileLoadedSet,
    memberWriteTargets,
    toSetListItem,
    type LoadedSet,
    type SetListItem,
} from "#components/model/setView";
export type { SetListItem };

/** One picker row: a pickable deck with its compiled stats. */
export interface SetPickerRow {
    slug: string;
    name: string;
    deckType: DeckType;
    /**
     * The deck's first simple folder (»Eigene« fallback) — the
     * picker's group heading. Defense only: saved decks always
     * carry a simple folder.
     */
    folder: string;
    count: number;
    learnedCount: number;
    hasErrors: boolean;
}

/**
 * The UI-facing set facade — the sets counterpart of the `decks`
 * facade. A set is device-local metadata (kk-sets), a pure view over
 * existing decks: reads compile the record with its member decks (ghost
 * slugs of deleted decks vanish at compile time — D14), writes go
 * through the sets store, and every learning value stays with the decks
 * themselves. The set type lock (D7, one DeckType per set) is enforced
 * on every membership write; drafts (`#drafts`) and archived decks
 * (`#archive`) can never be members (`core.blocksSetMembership`).
 * Convention: stores expose raw $state fields, facades expose getters.
 */
class SetsFacade {
    #records = $derived(new Map(setsStore.list.map((r): [Slug, SetRecord] => [r.slug, r])));

    // Derive-once join: the compiled set resolves each stored deck slug
    // against the decks facade's compiled decks — unknown slugs (deleted
    // decks) drop out here, never inside compileLoadedSet.
    #compiled = $derived(
        new Map(
            setsStore.list.map((record): [Slug, LoadedSet] => [
                record.slug,
                compileLoadedSet(record, this.#membersOf(record)),
            ])
        )
    );

    async init(): Promise<void> {
        // Both stores load here: compiled sets join set records with
        // deck content, so the facade owns both inits.
        await setsStore.init();
        await decks.init();
    }

    /** Home-section list items, in stored (creation) order. */
    get sets(): Record<string, SetListItem> {
        const out: Record<string, SetListItem> = {};
        for (const record of setsStore.list) {
            const set = this.#compiled.get(record.slug);
            if (set) out[set.slug] = toSetListItem(record, set);
        }
        return out;
    }

    /**
     * The fully compiled set (record + existing member decks); null for
     * unknown slugs. Reactive: any deck edit or answered card updates it.
     */
    load(slug: string): LoadedSet | null {
        return this.#compiled.get(slug as Slug) ?? null;
    }

    /**
     * Creates a set. The name is parsed like a deck title
     * (`parseDeckTitle` — its errors bubble to the caller's toast);
     * unknown decks, drafts or a type mix reject the write (null).
     * The slug is fresh and stable — renames never touch it.
     */
    async create(name: string, deckSlugs: string[]): Promise<SetRecord | null> {
        const members = this.#memberCandidates(deckSlugs);
        if (!members) return null;
        const parsedName: DeckTitle = parseDeckTitle(name);
        const createdAt = nowEpochMs();
        const record: SetRecord = {
            slug: newSetSlug(setsStore.list.map((r) => r.slug)),
            name: parsedName,
            deckSlugs: members.map((deck) => deck.slug as Slug),
            createdAt,
            updatedAt: createdAt,
        };
        await setsStore.upsert(record);
        return record;
    }

    /** Name-only update; the slug and the members stay untouched. */
    async rename(slug: string, name: string): Promise<void> {
        const record = this.#records.get(slug as Slug);
        if (!record) return;
        await setsStore.upsert({ ...record, name: parseDeckTitle(name), updatedAt: nowEpochMs() });
    }

    /** Deletes only the set record; member decks and progress stay. */
    async remove(slug: string): Promise<void> {
        await setsStore.removeRecord(slug);
    }

    /**
     * The membership write. `false` on an unknown deck, a draft, an
     * archived deck or a type mix — the UI shows the type-lock
     * message then. Duplicates drop, pick order survives, and the
     * stored `deckSlugs` become exactly the accepted list (D14's
     * lazy prune).
     */
    async setDecks(slug: string, deckSlugs: string[]): Promise<boolean> {
        const record = this.#records.get(slug as Slug);
        if (!record) return false;
        const members = this.#memberCandidates(deckSlugs);
        if (!members) return false;
        await setsStore.upsert({
            ...record,
            deckSlugs: members.map((deck) => deck.slug as Slug),
            updatedAt: nowEpochMs(),
        });
        return true;
    }

    // ── Learning actions (per member deck) ───────────────────────────

    /**
     * Marks every card of every member deck as seen in overview mode —
     * the set hero's skip-overview write. One store write per member
     * deck: progress stays in the members' own kk-state records.
     * Unknown slug, empty set, ghosts: no-op.
     */
    async markOverviewDoneAll(slug: string): Promise<void> {
        for (const [memberSlug, cardIds] of this.#writeTargets(slug)) {
            await learningStore.markOverviewDoneAll(memberSlug, cardIds);
        }
    }

    /**
     * Removes the per-card learning progress of every member deck —
     * the set hero's all-learned reset. Set metadata, deck content,
     * folders and study times stay untouched. Unknown slug, empty
     * set, ghosts: no-op.
     */
    async resetProgress(slug: string): Promise<void> {
        for (const [memberSlug, cardIds] of this.#writeTargets(slug)) {
            await learningStore.resetCards(memberSlug, cardIds);
        }
    }

    /**
     * Writes the pure-mode override of every member deck — the set
     * switch's bulk write (#44). One per-deck write per member: the
     * override stays in the members' own kk-state records, there is
     * no set-level state (a member added later keeps its own mode,
     * so the switch may go in-between again). Ghost members drop
     * out; unknown slug, empty set: no-op. Errors propagate to the
     * caller's boundary toast.
     */
    async setPureMode(slug: string, value: boolean): Promise<void> {
        const record = this.#records.get(slug as Slug);
        if (!record) return;
        for (const member of this.#membersOf(record)) {
            await decks.setPureMode(member.slug, value);
        }
    }

    /**
     * One [slug, cardIds] learning-write target per member deck, in
     * pick order — ghost members (deleted decks, drafts, archived
     * decks) drop out, so they never receive a write.
     */
    #writeTargets(slug: string): [string, CardId[]][] {
        return memberWriteTargets(this.#records.get(slug as Slug), (deckSlug) =>
            decks.load(deckSlug)
        );
    }

    /** Every deck the picker may offer: drafts and archived decks are never members. */
    decksForPicker(): Deck[] {
        return Object.values(decks.decks)
            .filter((deck) => !blocksSetMembership(deck.folders))
            .sort((a, b) => b.createdAt - a.createdAt);
    }

    /**
     * The picker's compiled rows: every pickable deck with its card
     * count, learned count, error marker and folder (the group
     * heading) — the set page's and the create form's pickers
     * render the same list.
     */
    get pickerRows(): SetPickerRow[] {
        return this.decksForPicker().map((deck) => {
            const loaded = decks.load(deck.slug);
            const cards = loaded?.cards ?? [];
            return {
                slug: deck.slug,
                name: deck.name,
                deckType: deck.deckType,
                folder: firstSimpleFolder(deck.folders) ?? FOLDER_DEFAULT,
                count: cards.length,
                learnedCount: cards.filter((card) => boxOfCard(card) === BOX_COUNT).length,
                hasErrors: (loaded?.errors.length ?? 0) > 0,
            };
        });
    }

    #membersOf(record: SetRecord): LoadedDeck[] {
        const members: LoadedDeck[] = [];
        for (const slug of record.deckSlugs) {
            const deck = decks.load(slug);
            if (deck && !blocksSetMembership(deck.folders)) members.push(deck);
        }
        return members;
    }

    /**
     * Resolves a membership list into valid member decks: existing,
     * neither draft nor archived, duplicates dropped, and all one deck
     * type (the first valid deck fixes it). Returns null when any
     * candidate violates the rules — callers surface that as the
     * type-lock case.
     */
    #memberCandidates(deckSlugs: readonly string[]): LoadedDeck[] | null {
        const members: LoadedDeck[] = [];
        let type: DeckType | undefined;
        for (const slug of deckSlugs) {
            if (members.some((deck) => deck.slug === slug)) continue;
            const deck = decks.load(slug);
            if (!deck || blocksSetMembership(deck.folders)) return null;
            if (type !== undefined && deck.deckType !== type) return null;
            type ??= deck.deckType;
            members.push(deck);
        }
        return members;
    }
}

export const sets = new SetsFacade();
