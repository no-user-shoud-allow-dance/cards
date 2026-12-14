import { ErrorCode, NscError } from "#lib/core/errors";
import { cardIdFromString, type CardId } from "#lib/core/deck/ids";
import { deckHashFromString, isDeckHash, type DeckHash } from "#lib/core/deck/hash";
import { isSlug, makeSlug, type Slug } from "#lib/core/deck/identity";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import { serialize, serializeCard } from "#lib/core/deck/serialize";
import type { DeckDocument } from "#lib/core/deck/document";
import { makeBox } from "#lib/core/learning/leitner";
import type { CardState, DeckState } from "#lib/core/learning/state";
import { makeEpochMs, type EpochMs } from "#lib/core/primitives";
import { validateBody, type ProgressBody, type TogetherBody } from "#lib/core/share/links";
import type { DeckEntry } from "#lib/repositories/decksRepository";
import type { SetRecord } from "#lib/repositories/setsRepository";

/**
 * Sync payload schema (the `t`/`p` bodies), versioned. Payloads carry
 * gzipped markdown on the wire (share links) — over the PeerJS data
 * channel the full-sync payload travels as one plain JSON string, no
 * gzip/base64, because the channel is binary and stays debuggable. That
 * message is a versioned envelope (`{ v: 2, decks, sets }`); a bare
 * array of `t` bodies is the v1 shape (decks only), still accepted so a
 * new client can sync with an already-open older peer.
 */

export function buildProgressBody(state: DeckState): ProgressBody {
    return {
        h: state.deckHash,
        s: state.streak,
        c: Object.values(state.cards).map((c): [CardId, number, number, number | null, 0 | 1] => [
            c.cardId,
            c.box,
            c.lapses,
            c.lastReviewed,
            c.overviewDone ? 1 : 0,
        ]),
    };
}

/** Rebuilds a DeckState from a validated p body (branded edges). */
export function progressBodyToState(body: ProgressBody): DeckState {
    const cards: Record<CardId, CardState> = {};
    for (const [id, box, lapses, lastReviewed, overviewDone] of body.c) {
        cards[cardIdFromString(id)] = {
            cardId: cardIdFromString(id),
            box: makeBox(box),
            lapses,
            lastReviewed: lastReviewed === null ? null : makeEpochMs(lastReviewed),
            overviewDone: overviewDone === 1,
        };
    }
    return {
        deckHash: deckHashFromString(body.h),
        updatedAt: makeEpochMs(0),
        streak: body.s,
        // studyTime is local-only (not part of the p wire body).
        studyTime: 0,
        cards,
    };
}

/**
 * Builds the t body of one deck: `head` (frontmatter + title) plus one
 * `[cardMarkdown, box, lapses, lastReviewed, overviewDone]` tuple per
 * card in deck order — head + all card lines = a valid deck file.
 */
export function buildTogetherBody(
    entry: DeckEntry,
    state: DeckState | null,
    hash: DeckHash
): TogetherBody {
    const head = serialize({ ...entry.doc, cards: [] }).trimEnd();
    return {
        h: hash,
        s: state?.streak ?? 0,
        head,
        c: entry.doc.cards.map((card) => {
            const cs = state?.cards[card.id];
            return [
                serializeCard(card),
                cs?.box ?? 1,
                cs?.lapses ?? 0,
                cs?.lastReviewed ?? null,
                cs?.overviewDone ? 1 : 0,
            ] as [string, number, number, number | null, 0 | 1];
        }),
    };
}

export interface DecodedTogether {
    doc: DeckDocument;
    states: Record<CardId, CardState>;
    deckHash: DeckHash;
}

/**
 * Parses a t body in one pass: head + card lines form the deck file;
 * each tuple's state attaches to the card at the same index (CardId =
 * content hash of the parsed card).
 */
export function decodeTogetherBody(body: TogetherBody): DecodedTogether {
    const raw = makeRawMarkdown(body.head + "\n" + body.c.map((t) => t[0]).join("\n") + "\n");
    const doc = parse(raw);
    if (doc.cards.length !== body.c.length) {
        throw new Error("t body: card count mismatch between head and tuples");
    }
    const states: Record<CardId, CardState> = {};
    doc.cards.forEach((card, i) => {
        const [, box, lapses, lastReviewed, overviewDone] = body.c[i]!;
        states[card.id] = {
            cardId: card.id,
            box: makeBox(box),
            lapses,
            lastReviewed: lastReviewed === null ? null : makeEpochMs(lastReviewed),
            overviewDone: overviewDone === 1,
        };
    });
    return { doc, states, deckHash: deckHashFromString(body.h) };
}

export interface FullSyncItem {
    entry: DeckEntry;
    state: DeckState | null;
    hash: DeckHash;
}

/**
 * One set body on the full-sync wire (#38). Members travel as deck
 * content hashes, never slugs — deck slugs are per-device and would not
 * resolve on the other side; the receiver maps hashes to its local
 * slugs after the deck merge.
 */
export interface SetsBody {
    /** Set slug — the stable identity (renames never touch it). */
    s: Slug;
    /** Set name — plain text here; the receiver parses it like a deck title. */
    n: string;
    /** Member deck content hashes in pick order; ghost members were skipped by the sender. */
    m: DeckHash[];
    /** Created-at timestamp. */
    c: EpochMs;
    /** Updated-at timestamp — the last-write-wins clock of the set merge. */
    u: EpochMs;
}

/**
 * Maps local set records to wire bodies: each member slug resolves to
 * its deck's content hash via `hashOfSlug`; member slugs without a deck
 * (deleted since — ghosts) are skipped, the same lazy filtering the set
 * compiler does.
 */
export function buildSetsBodies(
    records: readonly SetRecord[],
    hashOfSlug: ReadonlyMap<Slug, DeckHash>
): SetsBody[] {
    return records.map((record) => ({
        s: record.slug,
        n: record.name,
        m: record.deckSlugs.flatMap((slug) => {
            const hash = hashOfSlug.get(slug);
            return hash ? [hash] : [];
        }),
        c: record.createdAt,
        u: record.updatedAt,
    }));
}

/** The full-sync message: one JSON string — the v2 envelope with deck t bodies and set bodies. */
export function encodeFullSync(items: FullSyncItem[], sets: readonly SetsBody[]): string {
    return JSON.stringify({
        v: 2,
        decks: items.map((item) => buildTogetherBody(item.entry, item.state, item.hash)),
        sets,
    });
}

export interface DecodedFullSync {
    decks: DecodedTogether[];
    /** Set bodies — empty for the v1 bare-array shape (sets stay untouched then). */
    sets: SetsBody[];
}

/**
 * Validates and decodes a full-sync message from the data channel: the
 * v2 envelope, or a bare `t`-body array (v1 — decks only, sets
 * untouched). Malformed set bodies throw LINK_BAD_SHAPE (kind "sets").
 */
export function decodeFullSync(json: string): DecodedFullSync {
    let parsed: unknown;
    try {
        parsed = JSON.parse(json);
    } catch {
        throw new NscError(ErrorCode.LINK_INVALID_ENCODING, { reason: "json" });
    }
    if (Array.isArray(parsed)) return { decks: decodeDeckBodies(parsed), sets: [] };
    if (isV2Envelope(parsed)) {
        return { decks: decodeDeckBodies(parsed.decks), sets: parsed.sets.map(validateSetsBody) };
    }
    throw new NscError(ErrorCode.LINK_BAD_SHAPE, { kind: "sync", field: "envelope" });
}

function decodeDeckBodies(bodies: readonly unknown[]): DecodedTogether[] {
    return bodies.map((raw) => decodeTogetherBody(validateBody("t", raw) as TogetherBody));
}

/** Narrows a parsed value to the v2 envelope shape. */
function isV2Envelope(v: unknown): v is { decks: unknown[]; sets: unknown[] } {
    if (typeof v !== "object" || v === null) return false;
    const env = v as Record<string, unknown>;
    return env.v === 2 && Array.isArray(env.decks) && Array.isArray(env.sets);
}

/** A validated epoch-ms wire field (non-negative integer). */
function isEpochField(v: unknown): v is number {
    return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

/**
 * Field-by-field validation of one set body — a malformed body throws
 * the closed LINK_BAD_SHAPE error (kind "sets"). Content-level checks
 * (the name as a deck title) run in normalizeSetRecords on the record
 * path, so an over-long name drops the entry there instead of throwing.
 */
function validateSetsBody(raw: unknown): SetsBody {
    const bad = (field: string): NscError =>
        new NscError(ErrorCode.LINK_BAD_SHAPE, { kind: "sets", field });
    if (typeof raw !== "object" || raw === null) throw bad("body");
    const b = raw as Record<string, unknown>;
    if (typeof b.s !== "string" || !isSlug(b.s)) throw bad("s");
    if (typeof b.n !== "string") throw bad("n");
    if (!Array.isArray(b.m) || !b.m.every((h) => typeof h === "string" && isDeckHash(h))) {
        throw bad("m");
    }
    if (!isEpochField(b.c)) throw bad("c");
    if (!isEpochField(b.u)) throw bad("u");
    return {
        s: makeSlug(b.s.slice(0, 16), b.s.slice(17)),
        n: b.n,
        m: (b.m as string[]).map((h) => deckHashFromString(h)),
        c: makeEpochMs(b.c),
        u: makeEpochMs(b.u),
    };
}
