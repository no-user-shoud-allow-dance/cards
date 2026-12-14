/**
 * The central storage map: every database, object store, record prefix and
 * key the app uses in IndexedDB, localStorage and sessionStorage is defined
 * exactly once, here. Nothing above or beside this file may hard-code a
 * storage key — import the map instead. Pure constants and pure key
 * builders (no DOM access), so any layer may import it without cycles.
 */

export const STORAGE = {
    /** IndexedDB: one database; deck records and image blobs have their own store. */
    indexeddb: {
        dbName: "kk",
        /**
         * 2: adds the `images` object store (local card images).
         * The guarded onupgradeneeded creates it only when missing, so
         * the upgrade is a no-op for existing users beyond that.
         */
        dbVersion: 2,
        stores: { decks: "decks", images: "images" },
    },
    /** localStorage keys (used when the "small"/"large" engine picks localStorage). */
    localStorage: {
        settings: "kk-settings",
        folders: "kk-folders",
        /**
         * One JSON record with all sets (a set is a named collection of
         * deck slugs — UI metadata like kk-folders). The records sync
         * between devices over the full-sync envelope; share links stay
         * set-free.
         */
        sets: "kk-sets",
        /**
         * Device-local daily learning aggregates (one entry per active
         * day). Never on the sync/share wire, never imported — wiped by
         * the account reset with the other app-local keys.
         */
        stats: "kk-stats",
        persistenceProbe: "kk-__probe__-persistence",
        /**
         * Run-once marker of the 1.0.0 → 2.0.0 data migration: the boot
         * gate reads it synchronously (before hydration) to decide
         * whether to bounce to /migrate. Deliberately NOT wiped by the
         * account reset — a fresh start must not resurrect v1 progress.
         */
        v1Migration: "kk-v1-migration",
    },
    /** sessionStorage keys (tab-scoped hand-offs and one-shot flags). */
    sessionStorage: {
        importHandoff: "kk-import",
        draftDeck: "kk-draft-deck",
        sampleDialogDismissed: "kk-sample-dialog-dismissed",
    },
    /** Transient probe key of the engine capability detection; never persisted. */
    engineProbe: "kk-__probe__",
    /** Prefixes of the versioned records inside whichever engine holds them. */
    recordPrefix: {
        deck: "kk-deck:",
        state: "kk-state:",
        /** Quarantined corrupt records, preserved for manual recovery. */
        recovery: "kk-recovery:",
    },
} as const;

/** Record key of one deck (slug) inside the records engine. */
export function deckRecordKey(slug: string): string {
    return STORAGE.recordPrefix.deck + slug;
}

/**
 * Record key of one deck's learning state (deck slug) inside the records
 * engine. Legacy records were keyed by deck hash — see the state
 * repository for the one-off migration.
 */
export function stateRecordKey(slug: string): string {
    return STORAGE.recordPrefix.state + slug;
}

/** Recovery key of one quarantined corrupt record (`recovery:<uuid>`). */
export function recoveryRecordKey(uuid: string): string {
    return STORAGE.recordPrefix.recovery + uuid;
}

/** True when a localStorage key belongs to this app (known keys + record prefixes). */
export function isAppLocalKey(key: string): boolean {
    return (
        key === STORAGE.localStorage.settings ||
        key === STORAGE.localStorage.folders ||
        key === STORAGE.localStorage.sets ||
        key === STORAGE.localStorage.stats ||
        key === STORAGE.localStorage.persistenceProbe ||
        key === STORAGE.localStorage.v1Migration ||
        key.startsWith(STORAGE.recordPrefix.deck) ||
        key.startsWith(STORAGE.recordPrefix.state) ||
        key.startsWith(STORAGE.recordPrefix.recovery)
    );
}

/** All sessionStorage keys of the app (for a targeted clear instead of clear()). */
export const SESSION_KEYS: readonly string[] = Object.values(STORAGE.sessionStorage);
