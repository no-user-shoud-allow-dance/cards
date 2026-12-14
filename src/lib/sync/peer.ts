import Peer from "peerjs";
import type { DataConnection } from "peerjs";

import { errorMessage, SYNC } from "#messages/locale.svelte";
import { isNscError } from "#lib/core/errors";
import type { DeckHash } from "#lib/core/deck/hash";
import type { Slug } from "#lib/core/deck/identity";
import { makeDeckEntry } from "#lib/repositories/decksRepository";
import { deckStore } from "#lib/state/decks.svelte";
import { learningStore } from "#lib/state/learning.svelte";
import { setsStore } from "#lib/state/sets.svelte";
import { toastStore } from "#lib/state/toasts.svelte";
import {
    buildSetsBodies,
    decodeFullSync,
    encodeFullSync,
    type FullSyncItem,
    type SetsBody,
} from "#lib/sync/protocol";
import {
    applyRemoteDecks,
    localHash,
    mergeSyncSets,
    resolveSyncSets,
    type MergeResult,
} from "#lib/sync/merge";
import { syncStore } from "#lib/sync/store.svelte";

/**
 * PeerJS wiring only. No named rooms: the host's peer ID IS the room
 * identifier and the trust anchor. PeerId is built from
 * crypto.getRandomValues (12 base-36 chars after the "nsc-" prefix) —
 * whoever holds the ID is the trust anchor. The pairing payload (the
 * bare peer ID, base64url-encoded) travels via the `s` route.
 *
 * Signaling (the WebSocket to the free PeerJS cloud) is the fragile leg
 * of a session: the cloud is shared and intermittently slow, so every
 * connection goes through openSignaling() — bounded attempts with a
 * connect timeout — and a dropped signaling socket is reconnected with
 * the same peer ID while the session is live (#28).
 */
export type PeerId = string & { readonly __brand: "PeerId" };

export const PEER_PREFIX = "nsc-";

const PEER_ID_PATTERN = /^nsc-[a-z0-9]{12}$/;

/** The one checked constructor of PeerId. */
export function makePeerId(value: string): PeerId {
    if (!PEER_ID_PATTERN.test(value)) {
        throw new Error(`invalid peer id: ${value}`);
    }
    return value as PeerId;
}

/** Fresh host peer ID from crypto.getRandomValues (base-36, unpredictable). */
export function generatePeerId(): PeerId {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    let out = PEER_PREFIX;
    for (const b of bytes) out += (b % 36).toString(36);
    return makePeerId(out);
}

/** The one checked normalizer of PeerId input. */
export function normalizePeerId(input: string): PeerId {
    return makePeerId(input.trim());
}

/** One line of the sync log — shown in the UI via the sync store. */
function log(msg: string, ...args: unknown[]): void {
    const line = `[sync] ${msg}${args.length ? " " + args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ") : ""}`;
    syncStore.addLog(line);
}

function peerErrorMessage(type: string | undefined): string {
    switch (type) {
        case "peer-unavailable":
            return SYNC.peerUnreachable;
        case "network":
        case "timeout":
        case "server-error":
        case "socket-error":
        case "socket-closed":
            return SYNC.signalingFailed;
        case "unavailable-id":
            return SYNC.idTaken;
        default:
            return SYNC.connectionFailed;
    }
}

function handlePeerError(err: { type?: string; message?: string }): void {
    const type = err.type ?? "unknown";
    if (err.message) log("peer error:", type, err.message);
    else log("peer error:", type);
    surfaceSignalingFailure(type);
}

const SIGNALING_TIMEOUT_MS = 10_000;
const SIGNALING_MAX_ATTEMPTS = 3;
const SIGNALING_RETRY_DELAY_MS = 2_000;
/** Minimum time between two automatic reconnects (flood bound). */
const SIGNALING_RECONNECT_GRACE_MS = 30_000;
/** How long a data channel may take to open before the watchdog fires. */
const CHANNEL_OPEN_TIMEOUT_MS = 15_000;

/** Signaling failures a retry cannot fix — surfaced without retrying. */
const FATAL_PEER_ERRORS: ReadonlySet<string> = new Set([
    "unavailable-id",
    "browser-incompatible",
    "invalid-key",
]);

/** Monotonic session counter: superseded retry loops stop quietly. */
let syncSession = 0;

/**
 * In-flight teardown guard (#39): while a payload is applying, a
 * teardown request parks instead of destroying mid-apply — the apply's
 * finally runs it once the exchange settles.
 */
let applying = false;
let pendingTeardown = false;

interface SignalingPlan {
    /** Host room ID; null = server-assigned ID (join side). */
    peerId: PeerId | null;
    /** Role handlers registered on every attempt's peer (host: incoming connections). */
    wire?: (peer: Peer) => void;
    /** Runs once when signaling is first up (join: dial the host). */
    onOpen?: (peer: Peer) => void;
}

/** Sets the user-facing failure state for a PeerJS error type. */
function surfaceSignalingFailure(type: string): void {
    syncStore.status = "error";
    syncStore.error = peerErrorMessage(type);
}

async function localFullSync(): Promise<string> {
    await deckStore.init();
    await learningStore.init();
    await setsStore.init();
    // Wire items are keyed by content hash (peer matching); the local
    // state lookup is slug-keyed.
    const items: FullSyncItem[] = deckStore.entries.map((entry) => ({
        hash: localHash(entry),
        entry,
        state: learningStore.states[entry.slug as string] ?? null,
    }));
    // Set bodies carry member content hashes — deck slugs are per-device.
    const hashOfSlug = new Map(items.map((item): [Slug, DeckHash] => [item.entry.slug, item.hash]));
    return encodeFullSync(items, buildSetsBodies(setsStore.list, hashOfSlug));
}

/** Writes a merge result into the stores: unknown decks, merged states. */
async function applyItems(result: MergeResult): Promise<void> {
    for (const item of result.items) {
        const existing = deckStore.entries.find((e) => localHash(e) === item.hash);
        if (!existing) await deckStore.put(item.entry);
        if (item.state) {
            const slug = (existing ?? item.entry).slug as string;
            await learningStore.mergeRemote(slug, item.state);
        }
    }
}

async function applyRemotePayload(data: string): Promise<void> {
    // Guarded apply (#39): a teardown requested mid-exchange parks and
    // runs in the finally — the lifecycle triggers never cut an apply
    // in half (a pagehide mid-apply stays #29's finding 4).
    applying = true;
    try {
        const decoded = decodeFullSync(data); // throws NscError on bad payloads
        await deckStore.init();
        await learningStore.init();
        const local: FullSyncItem[] = deckStore.entries.map((entry) => {
            const hash = localHash(entry);
            return { hash, entry, state: learningStore.states[entry.slug as string] ?? null };
        });
        const result = applyRemoteDecks(local, decoded.decks, (doc) => makeDeckEntry(doc));
        await applyItems(result);
        await deckStore.refresh();
        // Sets resolve after the deck merge: both sides' decks are present,
        // so every member hash can map to a local slug.
        const setsApplied = await applyRemoteSets(decoded.sets);
        log(SYNC.applied(result.added, result.merged, setsApplied));
        toastStore.success(result.added === 1 ? SYNC.doneOne : SYNC.doneMany(result.added));
    } finally {
        applying = false;
        if (pendingTeardown) {
            pendingTeardown = false;
            syncStore.destroyPeer();
        }
    }
}

/**
 * Applies decoded set bodies (#38): member hashes resolve to local
 * slugs against the merged deck list (first deck per hash), zero-member
 * bodies are skipped and logged, the rest merge last-write-wins by
 * `updatedAt` and land through the sets store. Returns the number of
 * sets taken from the remote side.
 */
async function applyRemoteSets(bodies: readonly SetsBody[]): Promise<number> {
    await setsStore.init();
    const slugOfHash = new Map<DeckHash, Slug>();
    for (const entry of deckStore.entries) {
        const hash = localHash(entry);
        if (!slugOfHash.has(hash)) slugOfHash.set(hash, entry.slug);
    }
    const resolved = resolveSyncSets(bodies, slugOfHash);
    if (resolved.skipped > 0) log("sets skipped (no local member decks):", resolved.skipped);
    const local = [...setsStore.list];
    const merged = mergeSyncSets(local, resolved.records);
    // Records taken from the remote side are new object references;
    // local survivors are the snapshot's own references.
    for (const record of merged.records) {
        if (!local.includes(record)) await setsStore.upsert(record);
    }
    return merged.added + merged.merged;
}

/**
 * Makes a silent channel-establishment failure visible (#40): logs ICE
 * state transitions and bounds the open with a watchdog — a channel that
 * never opens (TURN relay unreachable, symmetric NAT) is reported instead
 * of leaving the join side at „Verbinde…" forever. The host room stays
 * open for further devices.
 */
function wireChannelWatchdog(conn: DataConnection): void {
    conn.peerConnection?.addEventListener("iceconnectionstatechange", () => {
        log("ice:", conn.peerConnection?.iceConnectionState ?? "unknown");
    });
    const timer = setTimeout(() => {
        log(SYNC.channelTimeout(CHANNEL_OPEN_TIMEOUT_MS / 1000));
        // Join dials exactly once per session: surface the actionable
        // failure. The host keeps its room; the log line is its report.
        if (!syncStore.peerId) {
            syncStore.status = "error";
            syncStore.error = SYNC.p2pFailed;
        }
        conn.close();
    }, CHANNEL_OPEN_TIMEOUT_MS);
    conn.on("open", () => clearTimeout(timer));
    conn.on("close", () => clearTimeout(timer));
}

function wireConnection(conn: DataConnection): void {
    wireChannelWatchdog(conn);
    conn.on("data", (data) => {
        void applyRemotePayload(data as string).catch((e: unknown) => {
            log("apply failed:", isNscError(e) ? errorMessage(e.code) : String(e));
            syncStore.status = "error";
            syncStore.error = isNscError(e) ? errorMessage(e.code) : SYNC.packageInvalid;
        });
    });
    conn.on("open", () => {
        syncStore.status = "connected";
        log(SYNC.channelOpen);
        // Each side sends exactly one message on open: the full-sync payload.
        void localFullSync()
            .then((payload) => conn.send(payload))
            .catch((e: unknown) => {
                log("send failed:", isNscError(e) ? errorMessage(e.code) : String(e));
            });
    });
    conn.on("close", () => {
        log(SYNC.connectionClosed);
        // The join side dials exactly once per session: a closed channel
        // ends it. The host keeps its room open for further joiners.
        if (!syncStore.peerId && syncStore.status !== "error") syncStore.status = "idle";
    });
    conn.on("error", (err) => handlePeerError({ type: (err as { type?: string }).type }));
}

/**
 * Tears an attempt peer down. Detaches from the store first: a peer
 * still in the store is "live", and teardown must not look like a lost
 * signaling connection to the disconnected handler.
 */
function disposePeer(peer: Peer): void {
    if (syncStore.peer === peer) syncStore.peer = null;
    peer.destroy(); // no-op when already destroyed
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Wires one peer's signaling lifecycle: resolves on the first `open`,
 * rejects with the PeerJS error type before that. After open, a dropped
 * signaling socket is reconnected with the same ID while the session is
 * live; other post-open errors surface as before.
 */
function wireSignaling(peer: Peer, plan: SignalingPlan): Promise<void> {
    return new Promise((resolve, reject) => {
        let settled = false;
        let lastReconnectAt = 0;
        peer.on("open", () => {
            if (!settled) {
                settled = true;
                resolve();
                log(SYNC.signalingConnected);
                plan.onOpen?.(peer);
            } else {
                log(SYNC.signalingReconnected);
            }
        });
        peer.on("error", (err: { type?: string }) => {
            if (!settled) {
                settled = true;
                reject(err.type ?? "unknown");
            } else if (syncStore.peer === peer && err.type !== "network") {
                // `network` accompanies every signaling drop — the
                // disconnected handler owns the recovery.
                handlePeerError(err);
            }
        });
        peer.on("disconnected", () => {
            if (syncStore.peer !== peer || peer.destroyed) return; // intentional teardown
            if (Date.now() - lastReconnectAt < SIGNALING_RECONNECT_GRACE_MS) {
                surfaceSignalingFailure("network");
                return;
            }
            lastReconnectAt = Date.now();
            log(SYNC.signalingLost);
            peer.reconnect();
        });
    });
}

/** Races the handshake against the connect timeout ("timeout" resolves last). */
function raceSignaling(peer: Peer, open: Promise<void>): Promise<Peer | string> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<string>((resolve) => {
        timer = setTimeout(() => resolve("timeout"), SIGNALING_TIMEOUT_MS);
    });
    return Promise.race([open.then(() => peer), timeout]).finally(() => clearTimeout(timer));
}

/** One signaling attempt: fresh peer, wired, raced against the timeout. */
async function attemptSignaling(plan: SignalingPlan): Promise<Peer | string> {
    const peer = plan.peerId ? new Peer(plan.peerId) : new Peer();
    syncStore.peer = peer;
    plan.wire?.(peer);
    log(SYNC.signalingConnecting);
    try {
        const outcome = await raceSignaling(peer, wireSignaling(peer, plan));
        if (outcome !== peer) disposePeer(peer);
        return outcome;
    } catch (failure) {
        disposePeer(peer);
        return typeof failure === "string" ? failure : "unknown";
    }
}

/**
 * Opens the signaling socket with a connect timeout and bounded retries.
 * Returns the connected peer, or null after surfacing the failure;
 * superseded or torn-down sessions stop quietly.
 */
async function openSignaling(plan: SignalingPlan, session: number): Promise<Peer | null> {
    const expectedStatus = plan.peerId ? "hosting" : "connecting";
    for (let attempt = 1; attempt <= SIGNALING_MAX_ATTEMPTS; attempt++) {
        if (session !== syncSession || syncStore.status !== expectedStatus) return null;
        if (syncStore.peerId !== plan.peerId) return null;
        const outcome = await attemptSignaling(plan);
        if (outcome instanceof Peer) return outcome;
        if (FATAL_PEER_ERRORS.has(outcome)) {
            surfaceSignalingFailure(outcome);
            return null;
        }
        if (attempt === SIGNALING_MAX_ATTEMPTS) break;
        log(SYNC.signalingRetry(attempt, SIGNALING_MAX_ATTEMPTS));
        await sleep(SIGNALING_RETRY_DELAY_MS);
        if (session !== syncSession || syncStore.status !== expectedStatus) return null;
    }
    surfaceSignalingFailure("network");
    return null;
}

/**
 * The sync lifecycle teardown (#39): page close (pagehide),
 * backgrounding (visibilitychange → hidden) and leaving /account all
 * run this one seam. Deferred while an exchange is applying — the
 * request parks and the apply's finally runs it — so the room's cloud
 * registration is released without cutting an apply in half. Silent by
 * design: destroyPeer resets the store without a toast; the manual
 * disconnect button keeps its friendly bye. Idempotent: a no-op when
 * no session is live.
 */
export function teardownSync(): void {
    if (applying) {
        pendingTeardown = true;
        return;
    }
    syncStore.destroyPeer();
}

/** Opens the host side: the peer ID is the room; QR/paste carries it via the `s` route. */
export function hostSync(): void {
    syncStore.destroyPeer();
    const peerId = generatePeerId();
    const session = ++syncSession;
    syncStore.peerId = peerId;
    syncStore.status = "hosting";
    syncStore.error = null;
    log("hosting as", peerId);
    void openSignaling(
        {
            peerId,
            wire: (peer) => {
                peer.on("connection", (conn) => {
                    log("incoming connection from", conn.peer);
                    wireConnection(conn);
                });
            },
        },
        session
    );
}

/** Joins the host identified by the peer ID. */
export function joinSync(hostPeerId: string): void {
    syncStore.destroyPeer();
    let target: PeerId;
    try {
        target = normalizePeerId(hostPeerId);
    } catch {
        syncStore.status = "error";
        syncStore.error = SYNC.invalidPeerId;
        return;
    }
    const session = ++syncSession;
    syncStore.status = "connecting";
    syncStore.error = null;
    log("joining", target);
    void openSignaling(
        {
            peerId: null,
            onOpen: (peer) => {
                log(SYNC.dialingHost);
                const conn = peer.connect(target, { reliable: true });
                wireConnection(conn);
            },
        },
        session
    );
}
