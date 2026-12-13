import { describe, expect, test } from "bun:test";
import {
    assertImageFile,
    createImagesRepository,
    IMAGE_MAX_BYTES,
    type ImageFileIssue,
} from "#lib/repositories/imagesRepository";
import type { BlobStore } from "#lib/storage/engine";
import { kkimgRefs } from "#lib/storage/kkimg";

/** In-memory BlobStore fake (tests never touch IndexedDB). */
function memoryBlobStore(): BlobStore {
    const blobs = new Map<string, Blob>();
    return {
        async put(hash, blob) {
            blobs.set(hash, blob);
        },
        async get(hash) {
            return blobs.get(hash) ?? null;
        },
        async delete(hash) {
            blobs.delete(hash);
        },
        async keys() {
            return [...blobs.keys()];
        },
    };
}

function imageFile(bytes: number, name = "bild.png", type = "image/png"): File {
    return new File([new Uint8Array(bytes)], name, { type });
}

/** sha-256 hex of a file's bytes — the expected kkimg key. */
async function sha256Hex(file: Blob): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Collects the rejection (or null) instead of relying on async matchers. */
async function rejection(fn: () => Promise<unknown>): Promise<unknown> {
    try {
        return await fn();
    } catch (error) {
        return error;
    }
}

describe("assertImageFile", () => {
    test("the type allowlist: png, jpeg, webp, gif pass", () => {
        for (const type of ["image/png", "image/jpeg", "image/webp", "image/gif"]) {
            expect(assertImageFile(imageFile(4, "b", type))).toBeNull();
        }
    });

    test("files outside the allowlist are unsupported", () => {
        for (const file of [
            imageFile(4, "a.txt", "text/plain"),
            imageFile(4, "a.svg", "image/svg+xml"),
            new File([new Uint8Array(4)], "no-type"),
        ]) {
            expect(assertImageFile(file)).toBe("unsupported" as ImageFileIssue);
        }
    });

    test("the 2 MB cap: at the limit passes, one byte over rejects", () => {
        expect(assertImageFile(imageFile(IMAGE_MAX_BYTES))).toBeNull();
        expect(assertImageFile(imageFile(IMAGE_MAX_BYTES + 1))).toBe("too-large" as ImageFileIssue);
    });
});

describe("kkimgRefs (raw-payload scan)", () => {
    const a = "aa".repeat(32);
    const b = "bb".repeat(32);

    test("extracts the hashes of image tokens, deduplicated", () => {
        const raw = `# T\nx - y ![Bild](kkimg:${a})\nz - w ![Anderes](kkimg:${a}) ![B](kkimg:${b})\n`;
        expect(kkimgRefs(raw)).toEqual([a, b]);
    });

    test("ignores https images and malformed refs", () => {
        const raw = [
            `# T`,
            `x - y ![Bild](https://x.de/a.png)`,
            `x - y ![](kkimg:${a.slice(0, 63)})`,
            `x - y ![](kkimg:${a.toUpperCase()})`,
            `x - y ![](kkimg:)`,
            `kein kkimg hier`,
        ].join("\n");
        expect(kkimgRefs(raw)).toEqual([]);
    });

    test("any 64-hex occurrence counts (conservative over-collection is safe)", () => {
        expect(kkimgRefs(`Text mit kkimg:${a} mitten drin`)).toEqual([a]);
    });
});

describe("removeUnusedBlobs (GC step)", () => {
    test("keeps referenced blobs, deletes the rest", async () => {
        const store = memoryBlobStore();
        const repo = await createImagesRepository(store);
        const keep = await repo.store(imageFile(4, "keep.png"));
        const drop = await repo.store(imageFile(5, "drop.png"));
        await repo.removeUnused([keep]);
        expect(await store.keys()).toEqual([keep]);
        expect(await store.get(drop)).toBeNull();
    });

    test("an empty referenced set deletes everything", async () => {
        const store = memoryBlobStore();
        await store.put("a".repeat(64), imageFile(1));
        await store.put("b".repeat(64), imageFile(2));
        const repo = await createImagesRepository(store);
        await repo.removeUnused([]);
        expect(await store.keys()).toEqual([]);
    });
});

describe("imagesRepository.store", () => {
    test("content-hash key: same bytes, same hash, one blob (dedupe)", async () => {
        const store = memoryBlobStore();
        const repo = await createImagesRepository(store);
        const file = imageFile(64);
        const first = await repo.store(file);
        const second = await repo.store(imageFile(64));
        expect(first).toBe(await sha256Hex(file));
        expect(second).toBe(first);
        expect(await store.keys()).toEqual([first]);
    });

    test("different bytes get different keys and get() returns the blob", async () => {
        const store = memoryBlobStore();
        const repo = await createImagesRepository(store);
        const one = await repo.store(imageFile(8, "eins.png"));
        const two = await repo.store(imageFile(16, "zwei.png"));
        expect(one).not.toBe(two);
        const blob = await repo.get(one);
        expect(blob).not.toBeNull();
        expect(blob!.size).toBe(8);
    });

    test("a file that failed the edge validation is a programmer error", async () => {
        const repo = await createImagesRepository(memoryBlobStore());
        const error = await rejection(() => repo.store(imageFile(4, "a.txt", "text/plain")));
        expect(error instanceof Error).toBe(true);
    });

    test("without IndexedDB the repository reports unavailable", async () => {
        // bun tests run without IndexedDB — the degradation path itself.
        const repo = await createImagesRepository();
        expect(repo.available).toBe(false);
        expect(await repo.get("a".repeat(64))).toBeNull();
        await repo.removeUnused(["a".repeat(64)]); // no-op, must not throw
    });
});
