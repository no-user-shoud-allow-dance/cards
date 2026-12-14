import { describe, expect, test } from "bun:test";
import { ErrorCode, NscError } from "#lib/core/errors";
import { makeEpochMs } from "#lib/core/primitives";
import { makeRawMarkdown, parse } from "#lib/core/deck/parse";
import { serialize, serializeCard } from "#lib/core/deck/serialize";
import { hashDeckContent } from "#lib/core/deck/hash";
import { deckHashFromString, type DeckHash } from "#lib/core/deck/hash";
import { makeSlug, parseDeckTitle, type Slug } from "#lib/core/deck/identity";
import { answerCard, newDeckState } from "#lib/core/learning/state";
import type { DeckEntry } from "#lib/repositories/decksRepository";
import type { SetRecord } from "#lib/repositories/setsRepository";
import {
    buildSetsBodies,
    buildProgressBody,
    buildTogetherBody,
    decodeFullSync,
    decodeTogetherBody,
    encodeFullSync,
    progressBodyToState,
    type SetsBody,
} from "#lib/sync/protocol";

function entryOf(markdown: string): DeckEntry {
    const doc = parse(makeRawMarkdown(markdown));
    return {
        slug: makeSlug("0123456789abcdef", "aaaa"),
        createdAt: makeEpochMs(0),
        doc,
    };
}

const entry = entryOf("---\ntype: latin\n---\n# Verben\namo - lieben\nportare - tragen #verb\n");
const hash = hashDeckContent(entry.doc, serializeCard);
const cid = entry.doc.cards[0]!.id;
const state = answerCard(newDeckState(hash, makeEpochMs(100)), cid, true, makeEpochMs(200));

describe("progress body round-trip", () => {
    test("buildProgressBody → progressBodyToState preserves card states", () => {
        const body = buildProgressBody(state);

        expect(body.h).toBe(hash);
        expect(body.s).toBe(1);
        const back = progressBodyToState(body);
        expect(back.cards[cid]!.box).toBe(2);
        expect(back.cards[cid]!.lastReviewed).toBe(200);
        expect(back.streak).toBe(1);
    });
});

describe("together body round-trip", () => {
    test("head + card lines re-parse to the same deck; states attach by index", () => {
        const body = buildTogetherBody(entry, state, hash);

        expect(body.c).toHaveLength(2);
        const decoded = decodeTogetherBody(body);
        expect(serialize(decoded.doc)).toBe(serialize(entry.doc));
        expect(decoded.states[cid]!.box).toBe(2);
        expect(decoded.deckHash).toBe(hash);
        // second card has no state → defaults
        const cid2 = entry.doc.cards[1]!.id;
        expect(decoded.states[cid2]!.box).toBe(1);
    });
});

describe("full sync", () => {
    const SET_SLUG = makeSlug("0123456789abcdef", "ss01");
    const setBody: SetsBody = {
        s: SET_SLUG,
        n: "Lektion 1",
        m: [hash],
        c: makeEpochMs(10),
        u: makeEpochMs(20),
    };

    test("v2 envelope round-trip: deck t bodies and set bodies survive", () => {
        const json = encodeFullSync([{ entry, state, hash }], [setBody]);
        const decoded = decodeFullSync(json);
        expect(decoded.decks).toHaveLength(1);
        expect(serialize(decoded.decks[0]!.doc)).toBe(serialize(entry.doc));
        expect(decoded.decks[0]!.states[cid]!.box).toBe(2);
        expect(decoded.sets).toEqual([setBody]);
    });

    test("v1 bare-array message is accepted: decks only, sets untouched", () => {
        const json = JSON.stringify([buildTogetherBody(entry, state, hash)]);
        const decoded = decodeFullSync(json);
        expect(decoded.decks).toHaveLength(1);
        expect(decoded.sets).toEqual([]);
    });

    test("invalid messages throw typed errors", () => {
        const expectCode = (json: string, code: ErrorCode) => {
            try {
                decodeFullSync(json);
                throw new Error("should have thrown");
            } catch (e) {
                expect(e instanceof NscError && e.code === code).toBe(true);
            }
        };
        expectCode("not json", ErrorCode.LINK_INVALID_ENCODING);
        expectCode("{}", ErrorCode.LINK_BAD_SHAPE);
        expectCode(JSON.stringify({ v: 3, decks: [], sets: [] }), ErrorCode.LINK_BAD_SHAPE);
        expectCode(JSON.stringify({ v: 2, decks: "nope", sets: [] }), ErrorCode.LINK_BAD_SHAPE);
        expectCode(JSON.stringify([{ h: "zz" }]), ErrorCode.LINK_BAD_SHAPE);
    });

    test("malformed set bodies throw LINK_BAD_SHAPE with kind sets", () => {
        const envelope = (sets: unknown): string => JSON.stringify({ v: 2, decks: [], sets });
        const expectSetsShape = (sets: unknown) => {
            try {
                decodeFullSync(envelope(sets));
                throw new Error("should have thrown");
            } catch (e) {
                expect(e instanceof NscError && e.code === ErrorCode.LINK_BAD_SHAPE).toBe(true);
                expect(e instanceof NscError && e.details.kind).toBe("sets");
            }
        };
        expectSetsShape([null]);
        expectSetsShape([{ n: "x", m: [], c: 1, u: 1 }]);
        expectSetsShape([{ s: "nope", n: "x", m: [], c: 1, u: 1 }]);
        expectSetsShape([{ s: SET_SLUG, n: 5, m: [], c: 1, u: 1 }]);
        expectSetsShape([{ s: SET_SLUG, n: "x", m: ["zz"], c: 1, u: 1 }]);
        expectSetsShape([{ s: SET_SLUG, n: "x", m: [], c: -1, u: 1 }]);
        expectSetsShape([{ s: SET_SLUG, n: "x", m: [], c: 1, u: 1.5 }]);
    });
});

describe("buildSetsBodies", () => {
    test("member slugs map to content hashes; ghost members are skipped", () => {
        const deckA = makeSlug("0123456789abcdef", "aaaa");
        const ghost = makeSlug("0123456789abcdef", "dead");
        const record: SetRecord = {
            slug: makeSlug("0123456789abcdef", "ss01"),
            name: parseDeckTitle("Lektion 1"),
            deckSlugs: [deckA, ghost],
            createdAt: makeEpochMs(10),
            updatedAt: makeEpochMs(20),
        };
        const hashA = deckHashFromString("aaaaaaaaaaaaaaaa");
        const hashOfSlug = new Map<Slug, DeckHash>([[deckA, hashA]]);

        expect(buildSetsBodies([record], hashOfSlug)).toEqual([
            { s: record.slug, n: "Lektion 1", m: [hashA], c: 10, u: 20 },
        ]);
    });
});
