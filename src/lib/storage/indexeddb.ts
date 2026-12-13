import type { BlobStore, EngineKind, KeyValueEngine } from "#lib/storage/engine";

/**
 * IndexedDB engine: guarded migrations (onupgradeneeded creates every
 * missing store) and promisified requests. The database holds several
 * object stores (deck records, image blobs); the version bump that adds
 * one is a create-if-missing no-op for existing users.
 */

function openDatabase(
    dbName: string,
    version: number,
    storeNames: readonly string[]
): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName, version);
        request.onupgradeneeded = () => {
            for (const storeName of storeNames) {
                if (!request.result.objectStoreNames.contains(storeName)) {
                    request.result.createObjectStore(storeName);
                }
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        request.onblocked = () => reject(new Error("indexedDB blocked"));
    });
}

function toPromise<T>(request: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export function indexedDbEngine(
    dbName: string,
    version: number,
    storeNames: readonly string[],
    storeName: string
): KeyValueEngine {
    let dbPromise: Promise<IDBDatabase> | null = null;
    const db = (): Promise<IDBDatabase> => {
        dbPromise ??= openDatabase(dbName, version, storeNames);
        return dbPromise;
    };
    const store = async (mode: IDBTransactionMode): Promise<IDBObjectStore> => {
        const database = await db();
        return database.transaction(storeName, mode).objectStore(storeName);
    };
    return {
        kind: "indexeddb" as EngineKind,
        async get(key) {
            const value = (await toPromise((await store("readonly")).get(key))) as string | null;
            return value ?? null;
        },
        async set(key, value) {
            await toPromise((await store("readwrite")).put(value, key));
        },
        async delete(key) {
            await toPromise((await store("readwrite")).delete(key));
        },
        async keys() {
            return (await toPromise((await store("readonly")).getAllKeys())) as string[];
        },
    };
}

/**
 * Blob store over one object store of the same database — the images
 * capability. Opens (and migrates) the database once; `put` is
 * idempotent, so re-storing the same content hash is a no-op.
 */
export async function indexedDbBlobStore(
    dbName: string,
    version: number,
    storeNames: readonly string[],
    storeName: string
): Promise<BlobStore> {
    const database = await openDatabase(dbName, version, storeNames);
    const store = (mode: IDBTransactionMode): IDBObjectStore =>
        database.transaction(storeName, mode).objectStore(storeName);
    return {
        async put(hash, blob) {
            await toPromise(store("readwrite").put(blob, hash));
        },
        async get(hash) {
            const value = await toPromise(store("readonly").get(hash));
            return value instanceof Blob ? value : null;
        },
        async delete(hash) {
            await toPromise(store("readwrite").delete(hash));
        },
        async keys() {
            return (await toPromise(store("readonly").getAllKeys())) as string[];
        },
    };
}
