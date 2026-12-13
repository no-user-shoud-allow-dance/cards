import { idbBlobStore, indexedDbAvailable } from "#lib/storage/detect";
import type { BlobStore } from "#lib/storage/engine";

/**
 * Images repository — the edge for local card images („Lokale
 * Bilder"). A validated image is recompressed to WebP (canvas API, no
 * new dependency), stored once under its content hash (same bytes =
 * same hash = one blob) and referenced from the deck markdown as
 * `kkimg:<hash>`. The repository is engine-blind: it sees only the
 * BlobStore capability; without IndexedDB it reports unavailable and
 * the UI disables the feature.
 */

/** v1 size cap per image. */
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

/** v1 type allowlist. */
export const IMAGE_TYPES: readonly string[] = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/gif",
];

/** `accept` value of the file picker (the type allowlist). */
export const IMAGE_ACCEPT = IMAGE_TYPES.join(",");

/** Why an image file was rejected at the edge — the UI maps this to its message. */
export type ImageFileIssue = "too-large" | "unsupported";

/** Size/format validation at the edge; null when the file is storable. */
export function assertImageFile(file: Blob): ImageFileIssue | null {
    if (!IMAGE_TYPES.includes(file.type)) return "unsupported";
    if (file.size > IMAGE_MAX_BYTES) return "too-large";
    return null;
}

/** Quality of the WebP recompression (canvas toBlob, 0–1). */
const WEBP_QUALITY = 0.85;

/**
 * Recompresses a png/jpeg image to WebP via the canvas API — smaller
 * blobs for the same picture. Already-optimal formats (webp) and gifs
 * (a canvas re-encode would drop the animation) pass through, as does
 * any environment without the canvas APIs (SSR, tests): the original
 * bytes are the safe fallback everywhere.
 */
async function recompressToWebp(blob: Blob): Promise<Blob> {
    if (blob.type === "image/webp" || blob.type === "image/gif") return blob;
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return blob;
    try {
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const context = canvas.getContext("2d");
        if (!context) return blob;
        context.drawImage(bitmap, 0, 0);
        bitmap.close();
        const webp = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((out) => resolve(out), "image/webp", WEBP_QUALITY)
        );
        return webp !== null && webp.size < blob.size ? webp : blob;
    } catch {
        return blob;
    }
}

/** sha-256 of the bytes as lowercase hex — the kkimg key. */
async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * The GC step: deletes every blob whose hash is not referenced. A pure
 * wrapper around the store interface — the referenced set comes from
 * the caller (the raw-payload scan in storage/kkimg.ts).
 */
export async function removeUnusedBlobs(store: BlobStore, referenced: string[]): Promise<void> {
    const keep = new Set(referenced);
    for (const hash of await store.keys()) {
        if (!keep.has(hash)) await store.delete(hash);
    }
}

export interface ImagesRepository {
    /** False when no IndexedDB exists — the feature degrades (uploads disabled). */
    readonly available: boolean;
    /** Stores a validated image (recompressed to WebP); returns its content hash. */
    store(blob: Blob): Promise<string>;
    get(hash: string): Promise<Blob | null>;
    /** GC: deletes every blob whose hash is not in `referenced`. */
    removeUnused(referenced: string[]): Promise<void>;
}

function repositoryOver(store: BlobStore): ImagesRepository {
    return {
        available: true,
        async store(blob) {
            const issue = assertImageFile(blob);
            if (issue !== null) throw new Error(`image file rejected: ${issue}`);
            const finalBlob = await recompressToWebp(blob);
            const hash = await sha256Hex(await finalBlob.arrayBuffer());
            await store.put(hash, finalBlob);
            return hash;
        },
        get: (hash) => store.get(hash),
        removeUnused: (referenced) => removeUnusedBlobs(store, referenced),
    };
}

function unavailableRepository(): ImagesRepository {
    return {
        available: false,
        async store() {
            throw new Error("local images unavailable — no IndexedDB");
        },
        async get() {
            return null;
        },
        async removeUnused() {
            /* nothing persisted: nothing to collect */
        },
    };
}

/**
 * The images repository. Without an injected store it opens the
 * IndexedDB blob store itself; tests inject a memory fake. Without
 * IndexedDB it reports unavailable.
 */
export async function createImagesRepository(blobStore?: BlobStore): Promise<ImagesRepository> {
    if (blobStore) return repositoryOver(blobStore);
    if (!(await indexedDbAvailable())) return unavailableRepository();
    return repositoryOver(await idbBlobStore());
}
