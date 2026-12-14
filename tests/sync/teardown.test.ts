import { describe, expect, mock, test } from "bun:test";
import { parse, makeRawMarkdown } from "#lib/core/deck/parse";
import { makeSlug } from "#lib/core/deck/identity";
import { makeEpochMs } from "#lib/core/primitives";
import { newDeckState } from "#lib/core/learning/state";
import { localHash } from "#lib/sync/merge";
import { encodeFullSync, type FullSyncItem } from "#lib/sync/protocol";
import type { DeckEntry } from "#lib/repositories/decksRepository";

/**
 * The sync lifecycle teardown (#39): `teardownSync` parks while an
 * exchange is applying and runs when it settles, is idempotent across
 * repeated triggers, and is a no-op without a live session.
 *
 * peer.ts transitively imports the `.svelte.ts` stores — under Bun the
 * Svelte compiler does not run, so `$state` gets an identity polyfill
 * (the guard under test is imperative; reactivity is irrelevant). The
 * peerjs mock keeps hostSync off the signaling network: its handlers
 * wire onto a fake peer the test drives by hand.
 */

/** One fake peer's or connection's registered event handlers. */
type Handlers = Map<string, Array<(payload?: unknown) => void>>;

/** Minimal DataConnection stand-in: registry + emit + recorded sends. */
class FakeDataConnection {
    /** PeerJS field: the other side's peer id (logged on connect). */
    readonly peer = "nsc-remote000000";
    sent: unknown[] = [];
    #handlers: Handlers = new Map();

    on(event: string, handler: (payload?: unknown) => void): void {
        const handlers = this.#handlers.get(event) ?? [];
        handlers.push(handler);
        this.#handlers.set(event, handlers);
    }

    emit(event: string, payload?: unknown): void {
        for (const handler of [...(this.#handlers.get(event) ?? [])]) handler(payload);
    }

    send(payload: unknown): void {
        this.sent.push(payload);
    }

    close(): void {
        this.emit("close");
    }
}

/** Minimal Peer stand-in: no signaling server, events driven by the test. */
class FakePeer {
    destroyed = false;
    destroyCount = 0;
    #handlers: Handlers = new Map();

    on(event: string, handler: (payload?: unknown) => void): void {
        const handlers = this.#handlers.get(event) ?? [];
        handlers.push(handler);
        this.#handlers.set(event, handlers);
    }

    emit(event: string, payload?: unknown): void {
        for (const handler of [...(this.#handlers.get(event) ?? [])]) handler(payload);
    }

    destroy(): void {
        this.destroyed = true;
        this.destroyCount++;
    }

    reconnect(): void {
        // Never reached: an intentional teardown detaches from the store
        // before destroying, so no ghost reconnect fires.
    }

    connect(): FakeDataConnection {
        return new FakeDataConnection();
    }
}

// $state is a compiler directive, not a runtime function — identity is
// the un-compiled behavior of a plain field initializer.
(globalThis as unknown as { $state?: (value: unknown) => unknown }).$state = (value: unknown) =>
    value;

// The mock must be registered before peer.ts is first imported.
mock.module("peerjs", () => ({ default: FakePeer }));

const { hostSync, teardownSync } = await import("#lib/sync/peer");
const { syncStore } = await import("#lib/sync/store.svelte.ts");
const { deckStore } = await import("#lib/state/decks.svelte.ts");

/** A valid full-sync package: one deck the receiving store does not know. */
const doc = parse(makeRawMarkdown("---\ntype: latin\n---\n# Verben\namo - lieben\n"));
const entry: DeckEntry = {
    slug: makeSlug("0123456789abcdef", "aaaa"),
    createdAt: makeEpochMs(0),
    doc,
};
const hash = localHash(entry);
const item: FullSyncItem = { hash, entry, state: newDeckState(hash, makeEpochMs(100)) };
// Empty sets bodies: the v2 envelope's shape, no set records (#38).
const payload = encodeFullSync([item], []);

/** The fake peer hostSync registered, or a loud failure. */
function livePeer(): FakePeer {
    const peer = syncStore.peer as unknown as FakePeer | null;
    if (peer === null) throw new Error("hostSync did not register a peer");
    return peer;
}

/** Lets the apply's microtask cascade drain (memory engine, no real IO). */
async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("teardownSync — the sync lifecycle teardown (#39)", () => {
    test("without a live session it is a no-op", () => {
        teardownSync();
        teardownSync();

        expect(syncStore.status).toBe("idle");
        expect(syncStore.peer).toBeNull();
        expect(syncStore.peerId).toBeNull();
        expect(syncStore.error).toBeNull();
    });

    test("repeated triggers tear a live session down exactly once", () => {
        hostSync();
        const host = livePeer();

        teardownSync();
        teardownSync();

        expect(host.destroyCount).toBe(1);
        expect(syncStore.status).toBe("idle");
        expect(syncStore.peer).toBeNull();
        expect(syncStore.peerId).toBeNull();
    });

    test("requested mid-apply it parks and runs when the exchange settles", async () => {
        hostSync();
        const host = livePeer();
        host.emit("open"); // signaling up, room open

        const conn = new FakeDataConnection();
        host.emit("connection", conn); // the host wires the incoming channel
        conn.emit("open"); // connected; the host's own payload send starts

        // The data handler enters the guarded apply synchronously and
        // suspends at its first await — the guard is armed.
        conn.emit("data", payload);
        teardownSync();
        teardownSync(); // repeated triggers stay parked

        expect(host.destroyCount).toBe(0);
        expect(syncStore.status).toBe("connected");

        await settle();

        // The exchange settled fully — no half-apply — then the parked teardown ran.
        expect(deckStore.entries).toHaveLength(1);
        expect(host.destroyCount).toBe(1);
        expect(syncStore.peer).toBeNull();
        expect(syncStore.peerId).toBeNull();
        expect(syncStore.status).toBe("idle");
    });
});
