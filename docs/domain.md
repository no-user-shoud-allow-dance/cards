# NSC — Domain model

What the concepts _mean_ — the mental model that prevents real bugs. `ARCHITECTURE.md` answers _where code lives_; this page answers _what the words mean_. Ground truth: `src/lib/core/` (especially `src/lib/core/learning/state.ts`, `src/lib/core/learning/leitner.ts`, `src/lib/core/deck/ids.ts`, `src/lib/core/deck/hash.ts`, `src/lib/core/deck/identity.ts`).

verified: 2026-12-14 — re-verify and bump this date when you change `src/lib/core/`.

## The identity trichotomy

Every card exists under three different ids. Using the wrong one is the classic bug — each id has exactly one job:

| Identity           | Shape                            | Constructed by                                            | Use it for…                                                 | Never for…         |
| ------------------ | -------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------- | ------------------ |
| Content `CardId`   | 16-hex FNV-1a hash of front+back | `makeCardId` in `src/lib/core/deck/ids.ts`                | learning state keys, share/sync payloads, progress records  | UI list keys       |
| Positional view id | `` `${slug}/${index}` ``         | `entryToLoadedDeck` in `src/components/model/deckView.ts` | UI keys: lists, keyed each-blocks, moon toggle, reset       | persisted state    |
| Deck `Slug`        | `<16-hex>-<4 base36>`            | `makeDeckSlug` in `src/lib/storage/schema.ts`             | record identity: `kk-deck:`/`kk-state:` keys, routes, links | content comparison |

Invariants:

- A `CardId` is **stable across edits of other cards** (inserting/deleting shifts no ids) and across devices — the hash is computed from the card's canonical front+back, so it is identical on every peer. Editing a card's hint changes its `CardId` (hints are content); toggling the moon (`hidden`) does not.
- The positional view id is **unstable by design** — it exists only inside a compiled `LoadedDeck` for one render. Persisting it (or putting it on the wire) silently corrupts progress after any deck edit.
- The `Slug` is **record identity, not content identity**: it is minted once (deck hash + 4-char random suffix) and never recomputed.

## Leitner semantics

- Boxes run `1..BOX_COUNT` (= 6); only `makeBox`/`promote`/`demote` construct a `Box`. A card that was never answered **counts as box 1** — its `CardState` record does not exist yet (the per-card map is sparse: only touched cards).
- `promote` = one box up, capped at `BOX_COUNT`; `demote` = **always box 1**, from wherever. Box 6 means learned („Gelernt"); boxes 1–5 display as Roman numerals.
- A wrong answer is a **lapse** (per-card total, never reset); the deck-level **streak** counts consecutive correct answers deck-wide and resets to 0 on any wrong answer. Streak is not a box, not per-card, and not a session counter.
- **Study time** is a monotonic deck-level total in ms (`studyTime`), accumulated by `recordStudyTime`. It is neither the streak nor the `lastReviewed` timestamps.
- **The moon** (`hidden` on the card) is _content_, not learning state: it lives in the deck document/markdown, and every review/cram queue skips hidden cards. Sleeping a card does not touch its `CardState`.
- `overviewDone` is a per-card "seen in Überblick" flag that survives reloads and sessions. `overviewComplete` is **derived, never stored**: true when every card's `overviewDone` is set (an empty deck is never complete) — adding cards makes a completed deck incomplete again, automatically.

## The wire/local split

Two records mix fields that travel with fields that never do — the split is normative for any sync/share/backup work:

| Field group                                                                             | Travels on the wire (`p`/`t` bodies, device sync) | Why                                                                                                                                                               |
| --------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `deckHash`, `streak`, per-card states (`box`, `lapses`, `lastReviewed`, `overviewDone`) | yes                                               | genuine learning progress, merged device-agnostically                                                                                                             |
| set records (`kk-sets`: name, member hashes, `createdAt`/`updatedAt`)                   | device sync only — set bodies in the v2 envelope  | organization metadata merged device-agnostically: members resolve by content hash, records merge last-write-wins by `updatedAt`; never in `c`/`p`/`t` share links |
| `folders`, `pureMode`                                                                   | **never**                                         | device-local organization/preference; the pure-mode override is three-valued: absent = follow the global default, `true`/`false` = pinned (#44)                   |
| `studyTime`                                                                             | **never**                                         | local-only counter; the merge is `Math.max` on locally accumulated values                                                                                         |

- Device sync carries the versioned full-sync envelope — `{ v: 2, decks: t bodies, sets: set bodies }`; a bare `t`-body array is the v1 shape (`encodeFullSync`/`decodeFullSync` in `src/lib/sync/protocol.ts`). Set members travel as deck content hashes (slugs are per-device); a remote state rebuilt from the wire has no `folders`/`pureMode`/`studyTime`, and `mergeDeckStates` keeps the **first argument's (local)** device-local fields verbatim.
- Share links carry only the fields of their kind (`c`: markdown, `p`: progress tuple list, `t`: both) — see `src/lib/core/share/links.ts`.

## Slug, hash, and what survives an edit

- `DeckHash` (content identity): FNV-1a over _title + type + cards_, **not** over `meta` — editing author/description/source must not change deck identity. Sync merges by `DeckHash`: identical hash means identical content, so the local entry wins and only states merge.
- `Slug` (record identity): minted once at creation. **Progress survives deck edits and renames** because `kk-state:<slug>` is keyed by slug alone — no re-keying, ever.
- Renaming a deck changes its `DeckHash` (the title is hashed) but not its slug — the state record simply follows.
- Editing a card's content changes that card's `CardId`; the old id's `CardState` is orphaned in the sparse map (accepted consequence — the card restarts at box 1).

## Where each write happens

| Operation          | Pure function (`src/lib/core/learning/state.ts`) | Callers                                                              |
| ------------------ | ------------------------------------------------ | -------------------------------------------------------------------- |
| answer a card      | `answerCard`                                     | `learningStore.answer` ← `decks.answer` ← `useCramSession.answer`    |
| add study time     | `recordStudyTime`                                | `learningStore.addStudyTime` ← `decks.addStudyTime` ← `useStudyTime` |
| mark overview-seen | `markOverviewDone`                               | `learningStore.markOverview` ← overview session                      |
| merge remote state | `mergeDeckStates`                                | `learningStore.mergeRemote` ← `src/lib/sync/peer.ts`                 |
