# NSC — Architecture

NSC is a local-first flashcard app for vocabulary learning (Latin, Ancient Greek, English) built on the Leitner spaced-repetition system. All learning data — decks, per-card learning state, settings — lives in the user's browser; there are no accounts. The only server is a pseudonymized, encrypted share-link KV endpoint.

This is the architectural map for agents working on the codebase. It complements `AGENTS.md` (the binding working rules) and answers: _where does code live, and which file governs which task?_ What the concepts _mean_ is `docs/domain.md`; commits, branches and PRs are `docs/git.md`; the plan workflow is `docs/plans.md`; the numbered design decisions (H1–H18) are `docs/design-h.md`.

verified: 2026-12-14 — re-verify and bump this date when you change what this file describes.

Two places in the code point at this file:

- `eslint.config.ts` enforces the import boundaries described in [Layers](#layers--dependency-direction).
- `src/messages/messages.ts` refers to the [terminology table](#messages--terminology) below.

## Stack

| Area         | Choice                                                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Framework    | SvelteKit 3 + Svelte 5 (runes only)                                                                                          |
| Language     | TypeScript, `strict`                                                                                                         |
| Build        | Vite 8; Bun is the only package/runtime tool (`bun`, `bunx` — never `npm`/`npx`)                                             |
| Deploy       | Vercel (`@sveltejs/adapter-vercel`)                                                                                          |
| Server data  | Upstash Redis over plain `fetch` (share links only)                                                                          |
| Docs         | mdsvex (`.svx` chapters; extensions .svelte.md, .md, .svx; German-only content)                                              |
| CSS          | PostCSS (nesting, simple-vars, each, color functions); design tokens in `src/app.pcss`                                       |
| Runtime deps | `peerjs` (device sync), `qr-code-styling` (QR codes), `jsqr` (QR scanning decode), `detectincognitojs` (private-mode detect) |

There is **no** svelte.config.js: the SvelteKit options — adapter, mdsvex preprocessing, extensions, forced runes mode (except libraries in `node_modules`) — live in `vite.config.ts`.

### Commands

| Command                     | Purpose                                                   |
| --------------------------- | --------------------------------------------------------- |
| `bun dev` / `bun run build` | dev server / production build                             |
| `bun run preview`           | preview the built app                                     |
| `bun run check`             | `svelte-check` type check                                 |
| `bun run lint`              | prettier `--check` + eslint (includes the boundary rules) |
| `bun run fix`               | format + `eslint --fix`                                   |
| `bun test`                  | Bun test runner (`tests/`)                                |

### Environment

Declared explicitly in `src/env.ts` (SvelteKit env vars), mirrored in `.env.example`:

- **Upstash**: `UPSTASH_KV_REST_API_URL`, `UPSTASH_KV_REST_API_TOKEN` (plus a read-only token, currently reserved). Required only for server links; `kvConfig()` returns `null` when unset.
- **Impressum**: `IMPRESSUM_NAME`, `IMPRESSUM_STREET`, `IMPRESSUM_ZIP`, `IMPRESSUM_CITY`, `IMPRESSUM_COUNTRY`, `IMPRESSUM_EMAIL` — rendered server-side by the legal pages.

## Runtime model

- **Local-first, CSR by default.** `src/routes/+layout.ts` sets `ssr = false`; app pages render client-side from browser storage, and `/` is prerendered as a static shell. Content routes with real server HTML opt back in: the `(docs)` group and `/offline`.
- **Service worker** (`src/service-worker/`): a new worker only announces itself; the app shows an update toast and calls `skipWaiting` only after the user confirms — no surprise reloads mid-study.
- **V1 → V2 migration**: one-shot and report-producing (`src/lib/migration-v1.0.0-v2.0.0.ts`), gated behind `/migrate` (`v1MigrationPending`). On failure, the v1 data stays in place, untouched.
- **PWA update flow**: see the service worker above; the client reloads on `controllerchange` after the user confirms.

## Layers & dependency direction

One direction, never reversed:

```
core → storage → repositories → state → sync / ui-model → components → routes

src/server  ──────────────────────────────▶  only +server.ts route endpoints
```

The boundaries are enforced by the local ESLint plugin `nsc` (`eslint.config.ts`):

| Rule                    | Enforcement                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `nsc/routes-use-barrel` | Files under `src/routes/` import lib code only via the `#lib` barrel (`src/lib/index.ts`), never `#lib/<subpath>`. Exception: `+server.ts` endpoints may also import `#lib/server/*`. |
| `nsc/core-is-pure`      | `src/lib/core/` may not import storage/state/sync/ui/messages/server, `$app/*`, or `svelte`. No DOM, no fetch — it runs unchanged under Bun tests.                                    |
| `nsc/server-only`       | `src/server/*` (KV client, hashing) is importable only from `+server.ts` endpoints.                                                                                                   |
| `nsc/no-markdown-leak`  | `getRaw`/`putRaw` — the raw-markdown exception — may be imported only inside `src/lib/storage/` and the editor route.                                                                 |

Import aliases (package.json `imports`, mirrored in `tsconfig.json`):

| Alias                          | Target                                               |
| ------------------------------ | ---------------------------------------------------- |
| `#lib`                         | `src/lib/index.ts` — routes' only lib import surface |
| `#lib/*`                       | `src/lib/*` — for intra-lib imports                  |
| `#components`, `#components/*` | UI barrel (`src/components/index.ts`) + subpaths     |
| `#messages/*`                  | `src/messages/*` — locale files, reactive accessor   |
| `#server`, `#server/*`         | server-only modules                                  |
| `#static/*`                    | `static/*`                                           |

The `#lib` barrel deliberately does **not** re-export everything: `deckStore`/`learningStore` are storage internals (the UI works on the `decks` facade and deck views instead), and the `Card`, `FlashCard`, `Toast`, `Dialog` types are not re-exported flat because they would clash with same-named components in `#components`.

## Data model: L0 → L1 → L2

Three representations, strictly separated:

- **L0 — raw deck markdown.** Frontmatter (`title`, `type`, `tags`, …), an H1 title, one `front - back` line per card, images (`https://` URLs or local `kkimg:<hash>` refs), `[hint]` ranges, style delimiters. L0 lives only in storage records, wire payloads, and the editor textarea (`getRaw`/`putRaw` is the single sanctioned crossing). Round-trip invariant: `serialize(parse(x)) === x`, and the serializer always writes the canonical form.
- **L1 — `DeckDocument`** (`src/lib/core/deck/document.ts`): the canonical JSON the whole app works on. Cards carry a stable `CardId` (content hash of front+back — inserting or deleting other cards never shifts it); sides are `StyledText` spans with `Hint` ranges.
- **L2 — view models** (`src/components/model/deckView.ts`): `Deck`, `LoadedDeck`, `FlashCard` — plain string-based views. Routes and components never touch `DeckDocument` directly.

**Branded types carry their invariants** — each has exactly one checked constructor; plain primitives only at the edges:

| Type                                                 | Where constructed                                                                            | Meaning                                                             |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `CardId`                                             | `src/lib/core/deck/ids.ts`                                                                   | 16-hex content hash of one card                                     |
| `DeckHash`                                           | `src/lib/core/deck/hash.ts`                                                                  | 16-hex FNV-1a deck hash — sync identity                             |
| `Slug`                                               | `src/lib/core/deck/identity.ts`, `src/lib/storage/schema.ts`                                 | deck id: content hash + 4-char random suffix                        |
| `Box`                                                | `src/lib/core/learning/leitner.ts`                                                           | Leitner box `0..BOX_COUNT` (= 6); only `makeBox`/`promote`/`demote` |
| `EpochMs`                                            | `src/lib/core/primitives.ts`                                                                 | validated timestamp                                                 |
| `FolderName`, `DeckTitle`, `ShareKey`, `RawMarkdown` | `src/lib/core/deck/identity.ts`, `src/lib/core/share/links.ts`, `src/lib/core/deck/parse.ts` | validated identity / wire strings                                   |

Leitner specifics: `BOX_COUNT = 6`; box 6 counts as learned („Gelernt"); UI labels are Roman numerals (`BOX_ROMANS`); cards without state count as box 1.

## Module map

```
src/
├── lib/                     # the domain, below the UI
│   ├── core/                # PURE domain: no DOM/Svelte/fetch — functions & types only
│   │   ├── deck/            # document (L1), parse, serialize, identity, ids, hash,
│   │   │                    #   inline (styles), hints, normalize, editor, format, highlight
│   │   ├── learning/        # leitner (boxes), state (DeckState/CardState),
│   │   │                    #   session (cram state machine), stats,
│   │   │                    #   compare (typing mode: normalization + grading + diff)
│   │   ├── share/           # links (kinds c/p/t/s/k), crypto (AES-256-GCM),
│   │   │                    #   codec (JSON → utf8 → gzip → base64url)
│   │   ├── errors.ts        # NscError + the closed ErrorCode set
│   │   └── primitives.ts    # EpochMs and friends
│   ├── storage/             # persistence capability (see below)
│   ├── repositories/        # one per aggregate, engine-blind: decks, state, settings, folders
│   ├── state/               # runes stores (.svelte.ts): decks, learning, settings, folders,
│   │                        #   dialog (session-only), toasts (session-only)
│   ├── sync/                # peer (PeerJS host/join), protocol (wire bodies), merge,
│   │                        #   serverShare (client of /api/share), share (link limits), store
│   ├── migration-v1.0.0-v2.0.0.ts   # one-shot v1 → v2 with report
│   ├── dynamic/             # serverless favicon/ico/manifest generation (sharp)
│   ├── utils/               # transitions
│   └── index.ts             # THE barrel — routes' only lib import surface
├── server/                  # server-only: kv (Upstash REST), keys, rateLimit,
│                            #   sensible (HMAC pseudonymization), apiErrors
├── messages/                # messages.ts (Messages contract), languages/de.ts + en.ts,
│                            #   locale.svelte.ts (reactive accessor)
├── components/
│   ├── model/               # ui-model layer: decks facade, deckView (L2), route classifier,
│   │                        #   flows (draftFlow, handoffFlow), studyActions, display
│   │                        #   (boxGroupsOf), print, cardEdit (the quick-edit open state)
│   ├── composables/         # useCramSession, useOverviewSession, useCardActions,
│   │                        #   useStudyTime, useMediaQuery, useLeaveGuard
│   ├── shared/ui/           # primitives: Button, Card, Dialog, Toast, TextInput, Spinner,
│   │                        #   SectionToggle (collapsible section headers), …
│   ├── layout/              # AppHeader/Footer, Breadcrumbs, ToastHost, DialogHost,
│   │                        #   PrivacyToast, ImpersistentToast
│   ├── home/ decks/ sets/ print/ sharing/ sync/        # feature components; the shared
│   │                                                    #   folder-choosing dialog lives in
│   │                                                    #   decks/FolderPickerDialog.svelte, the
│   │                                                    #   quick-edit card dialog in
│   │                                                    #   decks/CardEditDialog.svelte (one app-wide
│   │                                                    #   instance, driven by model/cardEdit.svelte),
│   │                                                    #   the shared deck grid in home/DeckGrid.svelte,
│   │                                                    #   the create-set dialog in sets/CreateSetDialog.svelte
│   ├── learning/            # StudyHero (the deck/set pages' shared hero), study sessions
│   └── docs/                # chapters/*.svx (German-only) + chapters.ts registry
├── routes/                  # see Routing
├── service-worker/          # announce-and-confirm update flow
├── app.pcss                 # design tokens: type system, colors, radii, shadows
└── env.ts                   # explicit env var declarations
```

Not code: `static/` (icons, `static/decks/barebones-deck.md` + `static/decks/sample-deck.md`, marketing, robots.txt), `tests/`, and `.vibe/` (vendored agent skills — lint-ignored).

## Walkthrough: answering a card

One annotated end-to-end trace — the layering in motion. Follow the files:

1. **UI event** — `src/components/learning/StudyControls.svelte` fires the `onRight`/`onWrong` props; the cram page (`src/routes/(deck)/cram/[slug]/+page.svelte`) calls `session.answer(right)` and shows the ~150 ms grade flash (H16) on the card edge. In typing mode the same row fires `session.submitTyped()` instead: it grades the typed string through core `compare` and calls the same `answer` below.
2. **Session composable** — `useCramSession.answer` (`src/components/composables/useCramSession.svelte.ts`) snapshots the card's compiled progress (for undo), then fires `decks.answer(deck.slug, cardId, correct)` with the content-hash `CardId` — not the positional view id — and picks the next card from its own queue: lowest non-empty box first, uniform random, the last two seen cards excluded.
3. **Facade** — `decks.answer` (`src/components/model/decks.svelte.ts`) forwards to the store. The facade is the UI's only deck surface; components never touch stores or records.
4. **Store** — `learningStore.answer` (`src/lib/state/learning.svelte.ts`) reads the deck's state record, applies the pure transition `answerCard` (`src/lib/core/learning/state.ts`: promote/demote via `src/lib/core/learning/leitner.ts`, lapse counting, deck streak, `updatedAt`), and saves the result.
5. **Persistence** — the repository writes the whole `DeckState` as the `kk-state:<slug>` record on `smallEngine` (`src/lib/storage/keys.ts`; repository interface in `src/lib/repositories/stateRepository.ts`).
6. **Reactivity** — `learningStore.states` is `$state`, so the facade's derived maps and the compiled `LoadedDeck` (`src/components/model/deckView.ts`) recompute; every progress display (box strips, ratios) updates by itself.
7. **Undo** — the composable replays its snapshot through `decks.restoreCard` → `learningStore.restoreCard`, writing the same record back.
8. **Study time** — `useStudyTime.observe` (`src/components/composables/useStudyTime.svelte.ts`) wraps the session actions (mouse and keyboard) to count active time and flushes through `decks.addStudyTime` → `recordStudyTime` — the write is queued, never blocking the answer path.
9. **Sync** — during device sync a merged remote state lands through `learningStore.mergeRemote` → `mergeDeckStates` (`src/lib/core/learning/state.ts`): per-card the newer `lastReviewed` wins; `folders`/`pureMode` stay local (first argument) verbatim.

## Reverse index

Problem → location. Start here when you know the _what_, not the _where_:

| You are looking for…                                 | It lives in…                                                                                                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deck markdown parsing / serialization (L0)           | `src/lib/core/deck/parse.ts`, `src/lib/core/deck/serialize.ts`                                                                                             |
| Card / deck identity (`CardId`, `DeckHash`, `Slug`)  | `src/lib/core/deck/ids.ts`, `src/lib/core/deck/hash.ts`, `src/lib/core/deck/identity.ts`                                                                   |
| Leitner transitions / learning-state records         | `src/lib/core/learning/leitner.ts`, `src/lib/core/learning/state.ts`                                                                                       |
| Session state machine / progress statistics          | `src/lib/core/learning/session.ts`, `src/lib/core/learning/stats.ts`                                                                                       |
| Typing mode: normalization, grading, reveal diff     | `src/lib/core/learning/compare.ts` (dictionaries re-exported by `src/components/model/replacements.ts`)                                                    |
| Storage keys / backend detection                     | `src/lib/storage/keys.ts`, `src/lib/storage/detect.ts`                                                                                                     |
| Wire bodies / link decoding                          | `src/lib/core/share/links.ts`, `src/lib/sync/protocol.ts`                                                                                                  |
| Sync merge logic                                     | `src/lib/sync/merge.ts` (decks and sets) + `mergeDeckStates` in `src/lib/core/learning/state.ts` (state)                                                   |
| The UI-facing deck surface (facade)                  | `src/components/model/decks.svelte.ts`                                                                                                                     |
| Bulk operations (/manage): pattern semantics + loops | `src/components/model/renamePattern.ts` (`applyRenamePattern`), `src/components/model/decks.svelte.ts` (`removeAll`/`moveAll`/`archiveAll`/`unarchiveAll`) |
| View models (L2: `Deck`, `LoadedDeck`, `FlashCard`)  | `src/components/model/deckView.ts`                                                                                                                         |
| Route classification (`RouteKind`)                   | `src/components/model/route.svelte.ts`                                                                                                                     |
| Session composables (cram / overview)                | `src/components/composables/useCramSession.svelte.ts`, `src/components/composables/useOverviewSession.svelte.ts`                                           |
| i18n (contract, locales, reactive accessor)          | `src/messages/messages.ts`, `src/messages/languages/de.ts` + `src/messages/languages/en.ts`, `src/messages/locale.svelte.ts`                               |
| Error codes                                          | `src/lib/core/errors.ts`                                                                                                                                   |
| Design tokens / type scale                           | `src/app.pcss`                                                                                                                                             |
| Migration v1 → v2                                    | `src/lib/migration-v1.0.0-v2.0.0.ts`                                                                                                                       |

## Known traps

One-liners with reasons — each cost a real session time:

- `createSession` (`src/lib/core/learning/session.ts`) is a separate pure state machine — the cram UI does **not** use it; `src/components/composables/useCramSession.svelte.ts` owns its own queue. Check which one you are extending before touching session logic.
- Svelte transition directives (`transition:` / `in:` / `out:`) cannot read CSS variables — durations and easings are plain numbers in TypeScript (`src/lib/utils/transitions.ts`), not tokens.
- .svelte.ts runes modules are compiled by Vite and not importable under plain `bun test` — extract the pure logic into a plain `.ts` module and test that (pattern: `src/components/model/sourceFieldDom.ts` + `tests/components/sourceFieldDom.test.ts`).
- The editor textarea's `wrap="off"` (`src/components/decks/DeckSourceEditor.svelte`) is what makes the source⇄preview line-metric math exact — do not "fix" it.
- A `Messages` key that lands in only one locale is a failing `tests/messages.test.ts` — both locales change together, always.
- Raw deck markdown is L0: only storage, wire payloads and the editor textarea ever see it (`getRaw`/`putRaw` — lint-enforced, no exceptions beyond the sanctioned one).
- `deckStore`/`learningStore` are off the `#lib` barrel on purpose — the UI goes through the `decks` facade; importing a store from a route is a boundary violation.

## Storage: a capability, not a location

- Everything above `src/lib/storage/` sees only the `KeyValueEngine` interface and repository interfaces. No store, component, or route can tell which backend answered.
- `src/lib/storage/detect.ts` is the one place that picks backends:
    - `largeEngine()` — deck records (large, rarely written): IndexedDB → localStorage → sessionStorage → memory.
    - `smallEngine()` — per-answer records (learning state, settings): localStorage → IndexedDB → sessionStorage → memory.
    - Worst case is `memoryEngine()` — the UI then shows the explicit data-loss notice.
- All keys live in the central `STORAGE` map (`src/lib/storage/keys.ts`): localStorage `kk-settings` / `kk-folders` / `kk-sets` / `kk-stats`, record prefixes `kk-deck:` / `kk-state:` / `kk-recovery:`, sessionStorage keys (draft + import hand-off), probe keys. Never write a key literal anywhere else; `isAppLocalKey()` enables targeted clears instead of `clear()`.
- Deck records (`src/lib/storage/schema.ts`): `{ slug, createdAt, payload }` with `payload = base64url(gzip(markdown))` — L0 handled only inside storage.
- Corrupt records are quarantined under `kk-recovery:<uuid>` (`stashForRecovery`) and the original key deleted: one bad record never breaks loading, and the data stays recoverable.
- `src/lib/storage/impersistent.ts` detects incognito/blocked storage (via `detectincognitojs`) so the UI can warn about data loss.

## Repositories & state stores

Repositories (one per aggregate; interface convention `get / list / put / remove` + passthroughs):

- `decksRepository` — deck entries on `largeEngine`; owns the `getRaw`/`putRaw` markdown exception.
- `stateRepository` — per-deck `DeckState` on `smallEngine`: per-`CardId` `CardState` (box, lapses, lastReviewed, overviewDone), streak, study time (study time is local-only — it is not part of wire payloads).
- `settingsRepository` — one versioned `kk-settings` record (locale, theme, print options, …).
- `foldersRepository` — one versioned `kk-folders` record: section-expansion state (home-page folders, drafts/archive sections, set-page sections). Unknown keys read closed.
- `setsRepository` — one versioned `kk-sets` record: the list of sets (name + ordered deck-slug list + `updatedAt`, the sync LWW clock). Set records travel on the device-sync wire (never in share links); learning progress stays in the member decks' `kk-state` records.

State stores are Svelte 5 runes modules (.svelte.ts): `deckStore`, `learningStore`, `settingsStore`, `foldersStore`, `setsStore`, plus session-only `dialogStore` (one dialog at a time; `open()` resolves with confirm/cancel) and `toastStore` (maps `ErrorCode` → text). The quick-edit open state `cardEditStore` (`src/components/model/cardEdit.svelte.ts`, #62 — a ui-model store, since its open shape is the `FlashCard` view) lives outside `src/lib/state/` and respects the same one-modal rule: opening the card dialog dismisses a pending confirm dialog, a confirm dialog opened later closes the card dialog. `deckStore`/`learningStore` are deliberately not re-exported by the barrel: the UI works on the `decks` facade and compiled deck views (`src/components/model/`), never on stores or records.

Store-vs-facade conventions (the pattern `src/components/model/decks.svelte.ts` established):

- **Stores expose raw `$state` fields; facades expose getters** — a facade's public surface is read-only `get` properties plus async action methods, so consumers can never write around the store.
- **Read paths are derive-once maps**: `#bySlug = $derived(new Map(...))` and friends — one store change invalidates every cache in a single pass, and readers pay a Map lookup instead of re-hashing/re-serializing a deck. Derive once, then look up.
- **The facade compiles, the UI renders**: `LoadedDeck` joins content + folders + progress + study time (`entryToLoadedDeck` in `src/components/model/deckView.ts`); routes and components never assemble state themselves.

## Sync & sharing

Link kinds — the path letter is the only version tag; bodies are unversioned (`src/lib/core/share/links.ts`):

| Route           | Kind     | Payload                             |
| --------------- | -------- | ----------------------------------- |
| `/c/{payload}`  | content  | one deck's markdown                 |
| `/p/{payload}`  | progress | one deck's learning state           |
| `/t/{payload}`  | together | deck + progress                     |
| `/s/{peerId}`   | sync     | PeerJS pairing id                   |
| `/k/{id}.{key}` | server   | encrypted server link (AES-256-GCM) |

- Wire codec (`src/lib/core/share/codec/`): `JSON → utf8 → gzip → base64url`, no padding, implemented without `atob`/`btoa` so the pure core runs under Bun tests. Incoming payloads are size-capped (gzip-bomb guard).
- Server links (`/k`): the markdown is encrypted **client-side** — ciphertext = `base64url("k1" ‖ nonce(12) ‖ AES-256-GCM(gzip(markdown)) ‖ tag)`; the 256-bit key lives only in the URL path and never reaches the server.
- Device sync (PeerJS, `src/lib/sync/peer.ts`): host/join via `/s/{peerId}` links, with an explicit consent dialog before connecting; the full-sync package travels as one plain JSON string over the data channel (no gzip/base64 there) — a versioned envelope: `{ v: 2, decks, sets }` with deck `t` bodies plus set bodies; a bare `t`-body array is the v1 shape, still accepted for older peers (#38). `src/lib/sync/merge.ts` merges decks by `DeckHash`/`CardId` — new decks are added, card states merged — and sets by set slug: members travel as content hashes (slugs are per-device), resolve to local slugs after the deck merge, and merge last-write-wins by `updatedAt` (equal stamps keep the local record; no delete propagation — parity with decks). Signaling (free PeerJS cloud, no SLA — the app's one dependency beyond the KV endpoint) is the fragile leg: every connect runs through `openSignaling()` with a 10 s timeout, 3 attempts and fatal errors surfaced without retry; a dropped signaling socket reconnects with the same peer ID while the session is live (30 s flood bound). The data channel itself is watched too (#40): ICE state changes are logged, a channel that does not open within 15 s is reported — the join side gets an actionable same-network error (TURN relay unreachable), the host room stays open; a closed data channel ends a join session (`idle`) while the host room stays open for further joiners. The sync log records the whole journey (signaling → dial → ICE → channel) so stalls are diagnosable.
- Peer lifetime (#39): a sync session lives exactly as long as its `SyncPeer` card is mounted × the page stays visible — `pagehide` (tab close), `visibilitychange → hidden` (backgrounding; not bare `blur`, so desktop dual-window hosting survives focus switches) and leaving `/account` (component unmount) all run the one guarded `teardownSync()` in `src/lib/sync/peer.ts`. While a payload is applying, the teardown parks and runs when the exchange settles; a `pagehide` mid-apply stays #29's finding 4. The teardown is silent (`destroyPeer`, no toast) — a backgrounded host releases its cloud registration at once instead of leaving joiners dialing a dead room. No auto-restore: returning to the page does not resurrect a room, the user re-hosts deliberately.
- Every share/sync link resolves through the `(protocols)` routes: `src/components/model/handoffFlow.ts` decodes once, writes a sessionStorage hand-off record, and redirects to the consuming flow. No consumer route parses URLs or anchors — one input source.

## Server: one endpoint pair, privacy-first

- `POST /api/share` — body `{ ciphertext }`; stores under a fresh 128-bit id (22-char base64url), returns `{ id }`. Ciphertext capped at ~4 MB; 5 uploads per IP per hour.
- `GET /api/share/{id}` — returns ciphertext + meta (createdAt, size, downloads); 100 downloads per IP per hour; 404 once expired.
- Records: `share:{id}` + `share:{id}:meta`, TTL **2 days**. There is no delete endpoint — links simply expire. All server keys are defined once in `src/server/keys.ts`.
- Rate limiting stores only `HMAC-SHA256(IP)`, keyed with the KV token (DSGVO pseudonymization; raw IPs never land in Redis); hour buckets expire after one hour.
- The API speaks English on the wire: stable `error` codes (`bad_request`, `rate_limited`, `unavailable`, `not_found`, `server_error`) plus an English `message`. The client maps code → German via `readApiError` (`src/lib/sync/serverShare.ts`).
- Upstash access is a minimal REST client on plain `fetch` (`src/server/kv.ts`); no vendor SDK. Without env vars, `kvConfig()` is `null` → server links report „not configured".

## Messages & terminology

- Every user-facing string exists in exactly one place per locale: `src/messages/languages/de.ts` and `src/messages/languages/en.ts`, both typed as `Messages` (`src/messages/messages.ts`). `tests/messages.test.ts` deep-compares the locales, so a string added to one locale is a failing test until the other matches. Known gap: the audit in the „Better frontend" plan issue (#11, item 10) lists dozens of hardcoded German literals that bypass this system — the sweep is planned there, not yet done.
- Import the reactive accessor `#messages/locale.svelte` (stable section facades like `UI`, `SYNC`, `SHARE` over a `$state` locale) — never a language file directly; static imports cannot react to a language switch. The barrel re-exports the accessor as a namespace (`export * as messages` in `src/lib/index.ts`): **routes** import `messages` from `#lib`, **components** import the facades from `#messages/locale.svelte`.
- Errors: exhaustive `Record<ErrorCode, string>` tables — a code without a message is a compile error. German sentences never live in core/sync logic; the UI catches once at the boundary and maps code → text.
- The German UI terms are **normative** — no synonyms per concept. One table, one truth: plans list only genuinely new rows and link here; when a plan is implemented its rows flip from `planned` to `shipped` (the `bun run docs` drift check then starts asserting them against the locale files — see [Documentation & drift checks](#documentation--drift-checks)).

| Concept                                         | German (normative)                                                                                                                                                       | English                                                                                                                                | Status  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| deck                                            | Stapel                                                                                                                                                                   | Deck                                                                                                                                   | shipped |
| card / front / back                             | Karte / Vorderseite / Rückseite                                                                                                                                          | Card / Front / Back                                                                                                                    | shipped |
| Leitner box (Roman numerals; box 6 = „Gelernt") | Box / Gelernt                                                                                                                                                            | Box / Learned                                                                                                                          | shipped |
| cram session                                    | Lernrunde                                                                                                                                                                | Study session                                                                                                                          | shipped |
| overview mode                                   | Überblick                                                                                                                                                                | Overview                                                                                                                               | shipped |
| folder / special folder (prefix „#")            | Ordner / Spezial-Ordner                                                                                                                                                  | Folder / special folders                                                                                                               | shipped |
| hint / context / tags                           | Hinweis / Kontext / Tags                                                                                                                                                 | Hint / Context / Tags                                                                                                                  | shipped |
| deck type (latin / greek / english)             | Stapeltyp                                                                                                                                                                | Deck type                                                                                                                              | shipped |
| lapse / streak                                  | Fehler / Serie                                                                                                                                                           | Lapse / Streak                                                                                                                         | shipped |
| pure mode                                       | Pur-Modus                                                                                                                                                                | Pure mode                                                                                                                              | shipped |
| mixed-state hint (set pure-mode switch)         | Standardmäßig aus                                                                                                                                                        | Defaulting to off                                                                                                                      | shipped |
| moon (hide a card)                              | Schlafen legen / Aufwecken / Mond-Box                                                                                                                                    | Put to sleep / Wake up / Moon box                                                                                                      | shipped |
| continue learning                               | Weiter lernen                                                                                                                                                            | Continue learning                                                                                                                      | shipped |
| pin / unpin                                     | Anheften / Lösen                                                                                                                                                         | Pin / Unpin                                                                                                                            | shipped |
| draft (title form `Draft-n`)                    | Entwurf                                                                                                                                                                  | Draft                                                                                                                                  | shipped |
| drafts section                                  | Entwürfe                                                                                                                                                                 | Drafts                                                                                                                                 | shipped |
| archive                                         | Archiv                                                                                                                                                                   | Archive                                                                                                                                | shipped |
| archive action                                  | Archivieren                                                                                                                                                              | Archive                                                                                                                                | shipped |
| unarchive action                                | Aus dem Archiv holen                                                                                                                                                     | Unarchive                                                                                                                              | shipped |
| pairing (host / join)                           | Geräte koppeln / Host / Beitreten                                                                                                                                        | Pair devices / Host / Join                                                                                                             | shipped |
| server link / sync                              | Server-Link / Synchronisieren                                                                                                                                            | Server link / Synchronize                                                                                                              | shipped |
| sync-applied log line (with sets)               | applied: ${added} neue Stapel, ${merged} zusammengeführt, ${sets} Sets übernommen                                                                                        | applied: ${added} new decks, ${merged} merged, ${sets} sets applied                                                                    | shipped |
| host-scope hint (account page)                  | Der Raum bleibt nur geöffnet, solange diese Seite geöffnet und im Vordergrund ist.                                                                                       | The room stays open only while this page is open and in the foreground.                                                                | shipped |
| editor source / preview                         | Markdown / Vorschau                                                                                                                                                      | Markdown / Preview                                                                                                                     | shipped |
| format action                                   | Formatieren                                                                                                                                                              | Format                                                                                                                                 | shipped |
| print fields                                    | Nr. / Karte / Vorderseite / Rückseite / Kontext / Bild / Lernfeld                                                                                                        | No. / Card / Front / Back / Context / Image / Learning space                                                                           | shipped |
| set (named collection of decks)                 | Set / Sets / Neues Set / Set erstellen / Set nicht gefunden. / Dieses Set enthält noch keine Stapel. / Ein Set enthält nur Stapel eines Typs.                            | set / sets / New set / Create set / Set not found. / This set does not contain any decks yet. / A set only contains decks of one type. | shipped |
| study by tag (feature label)                    | Nach Tag lernen                                                                                                                                                          | Study by tag                                                                                                                           | shipped |
| learning direction (normal / reversed)          | Umgekehrt lernen                                                                                                                                                         | Learn reversed                                                                                                                         | shipped |
| typing mode                                     | Tipp-Modus / Tippen / Fast richtig / Antwort eingeben                                                                                                                    | Typing mode / Type / Almost right / Type your answer                                                                                   | shipped |
| statistics page                                 | Statistik / Aktivität / Lernserie: ${n} Tage / Heute / Pro Stapel                                                                                                        | Statistics / Activity / Streak: ${n} days / Today / Per deck                                                                           | shipped |
| problem cards                                   | Problemkarten / Problemkarten üben / Problemrunde                                                                                                                        | Problem cards / Practice problem cards / Remedial session                                                                              | shipped |
| local images                                    | Lokale Bilder / Bild / Enthält lokale Bilder, die nicht mit übertragen werden.                                                                                           | Local images / Image / Contains local images, which are not transferred.                                                               | shipped |
| move-dialog hint (deck page)                    | „${deckName}“ wird in diesen Ordner verschoben.                                                                                                                          | “${deckName}” will be moved to this folder.                                                                                            | shipped |
| moved toast (home drop)                         | „${deck}“ wurde nach „${folder}“ verschoben.                                                                                                                             | “${deck}” was moved to “${folder}”.                                                                                                    | shipped |
| drop-target hint (aria, folder section)         | Zum Verschieben hier ablegen                                                                                                                                             | Drop here to move                                                                                                                      | shipped |
| set kind label (Continue cards)                 | Set                                                                                                                                                                      | Set                                                                                                                                    | shipped |
| unsaved-changes dialog (editor)                 | Ungespeicherte Änderungen / Deine Änderungen sind noch nicht gespeichert. Wenn du den Editor verlässt, gehen sie verloren. / Verwerfen und verlassen / Weiter bearbeiten | Unsaved changes / Your changes haven't been saved. Leaving the editor will discard them. / Discard and leave / Keep editing            | shipped |
| folder page                                     | Ordner-Seite                                                                                                                                                             | folder page                                                                                                                            | shipped |
| open folder page (aria, folder section)         | Ordner-Seite öffnen: ${folder}                                                                                                                                           | Open folder page: ${folder}                                                                                                            | shipped |
| rename folder                                   | Ordner umbenennen                                                                                                                                                        | Rename folder                                                                                                                          | shipped |
| new folder name (label)                         | Neuer Ordnername                                                                                                                                                         | New folder name                                                                                                                        | shipped |
| delete folder                                   | Ordner löschen                                                                                                                                                           | Delete folder                                                                                                                          | shipped |
| delete-folder confirm title                     | Ordner „${folder}“ löschen?                                                                                                                                              | Delete folder "${folder}"?                                                                                                             | shipped |
| delete-folder confirm body                      | Alle ${n} Stapel wandern in den Ordner „Eigene“.                                                                                                                         | All ${n} decks move to "Eigene".                                                                                                       | shipped |
| empty folder page                               | Kein Stapel in diesem Ordner.                                                                                                                                            | No deck in this folder.                                                                                                                | shipped |
| batch summary (ok)                              | ${n} Stapel als Entwurf angelegt.                                                                                                                                        | ${n} decks created as drafts.                                                                                                          | shipped |
| batch result — created                          | Entwurf angelegt                                                                                                                                                         | Draft created                                                                                                                          | shipped |
| batch result — invalid                          | Nicht lesbar – bitte einzeln hochladen, um ihn im Editor zu prüfen.                                                                                                      | Unreadable — upload it on its own to inspect it in the editor.                                                                         | shipped |
| batch result — wrong type                       | Keine .md-Datei.                                                                                                                                                         | Not a .md file.                                                                                                                        | shipped |
| batch rename page                               | Stapel umbenennen                                                                                                                                                        | Rename decks                                                                                                                           | shipped |
| save-all action                                 | Alle Änderungen speichern                                                                                                                                                | Save all changes                                                                                                                       | shipped |
| rename-row error (reuses the title error texts) | Der Titel darf nicht leer sein. / Der Titel ist zu lang (maximal 100 Zeichen).                                                                                           | The title must not be empty. / The title is too long (100 characters max).                                                             | shipped |
| bulk management page                            | Stapel verwalten                                                                                                                                                         | Manage decks                                                                                                                           | shipped |
| bulk management subtitle                        | Stapel auswählen und gemeinsam umbenennen, verschieben, archivieren oder löschen.                                                                                        | Select decks and rename, move, archive or delete them together.                                                                        | shipped |
| selection mode                                  | Alle auswählen / Auswahl aufheben                                                                                                                                        | Select all / Clear selection                                                                                                           | shipped |
| selection count                                 | ${n} ausgewählt                                                                                                                                                          | ${n} selected                                                                                                                          | shipped |
| pattern rename                                  | Umbenennen nach Muster / Präfix / Suffix / Ersetzen / Ersetzen durch                                                                                                     | Rename by pattern / Prefix / Suffix / Find / Replace                                                                                   | shipped |
| ineligibility hint (drafts)                     | Entwürfe können nicht verschoben oder archiviert werden.                                                                                                                 | Drafts cannot be moved or archived.                                                                                                    | shipped |
| ineligibility hint (archived decks)             | Archivierte Stapel können nicht verschoben werden – hole sie vorher aus dem Archiv.                                                                                      | Archived decks cannot be moved — unarchive them first.                                                                                 | shipped |
| bulk move hint                                  | Dieser Stapel wird in diesen Ordner verschoben. / Diese ${n} Stapel werden in diesen Ordner verschoben.                                                                  | This deck will be moved to this folder. / These ${n} decks will be moved to this folder.                                               | shipped |
| bulk delete confirm                             | ${n} Stapel löschen? / Das Löschen lässt sich nicht rückgängig machen. Stapel, die in Sets Mitglied sind, verschwinden aus ihren Sets.                                   | Delete 1 deck? / Delete ${n} decks? / Deleting cannot be undone. Decks that are members of sets vanish from them.                      | shipped |
| quick-edit dialog (#62)                         | Karte bearbeiten                                                                                                                                                         | Edit card                                                                                                                              | shipped |
| card line (quick-edit input label, #62)         | Kartenzeile                                                                                                                                                              | Card line                                                                                                                              | shipped |
| preview label (quick-edit dialog, #62)          | Vorschau                                                                                                                                                                 | Preview                                                                                                                                | shipped |

## Routing

Groups under `src/routes/` (layout groups, not URL segments):

| Group          | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | home: continue-learning, drafts section, folder sections, archive section, create/docs cards                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `(deck)/`      | `/deck`, `/cram`, `/overview`, `/edit`, `/draft`, `/export`, `/print/[slug]` — the group layout provides the typed `data.slug`                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `(io)/`        | `/create`, `/import`, `/upload`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `(protocols)/` | `/c/…`, `/p/…`, `/t/…`, `/s/…`, `/k/…` link landings: decode once, hand off, redirect                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `(docs)/`      | `/docs` (7 mdsvex chapters, German-only), `/legal/*` (impressum SSR from env, datenschutz, lizenzen), `/sitemap` — opts into SSR                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `(dynamic)/`   | favicon / apple-touch-icon / `site.webmanifest` endpoints generated on the fly (`src/lib/dynamic/`, sharp)                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `api/share/`   | the KV endpoints (see above)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `sets/`        | `/sets/[slug]` (+ `overview`/`cram` sub-pages) — set management and its two study modes; the layout guards set existence                                                                                                                                                                                                                                                                                                                                                                                                                              |
| top level      | `/account`, `/folder/[name]` (one page per simple folder — the folder's exact, percent-encoded name; rename/delete live there), `/sfolder/[key]` (the special sections' pages — whitelist `drafts`/`archive`, unknown keys render the empty state), `/manage` (bulk operations — every deck in grouped selectable rows; select, then rename by pattern / move / archive / delete), `/migrate`, `/offline`, `/rename` (batch rename — the inline rename grid), `/stats` (+ `/stats/problem` — the „Problemrunde" remediation session), `+error.svelte` |

`src/components/model/route.svelte.ts` is the single route classifier (`RouteKind`), derived from `$app/state` — everything that branches on the current route derives from it.

## Styling

- All colors, radii, shadows, transitions, and the type system (`--font-*` roles, `--fs-1..8` scale) are CSS variables in `src/app.pcss`. Never hardcode hex values.
- Component-scoped `<style>` blocks; `:global()` only to target child component classes; selector families nested through `&`; mobile-first, shared breakpoint `@media (max-width: 540px)`.

## Tests

`bun test` runs `tests/`, which mirrors the layers: `deck`, `learning`, `share`, `sync`, `folders`, `errors`, `primitives`, `migration`, `messages` (de/en parity), `components`. Core's purity is what makes it directly testable under Bun without a DOM.

### Testing recipe

- Pure `src/lib/core/` and plain `.ts` model modules run directly under `bun test` (no DOM, no Svelte) — that is the point of the layering. Put new logic where it is testable.
- Run one file: `bun test tests/learning/state.test.ts`. Filter by test name: `bun test -t "merge"`.
- Runes modules (.svelte.ts) and components are not bun-testable — extract the pure part into a plain `.ts` module and test that instead (`src/components/model/sourceFieldDom.ts` is the pattern).
- New user-facing strings go into both locales in the same change; `tests/messages.test.ts` enforces the parity.
- The full verification line is `bun run lint && bun run check && bun test` — run it before handing work over; add `bun run docs` whenever you touched documentation.

## Documentation & drift checks

`bun run docs` runs `scripts/check-docs.ts` — the machine-checked contract between these documents and the code. It fails when:

1. a file path referenced by `AGENTS.md`, `README.md`, this file or `docs/*.md` does not exist (import aliases like `#lib` resolve through `package.json` `imports`);
2. a `shipped` term of the terminology table is missing from `src/messages/languages/de.ts` or `src/messages/languages/en.ts` (a `planned #N` term must reference its issue; `tests/messages.test.ts` covers the reverse direction);
3. the routing table disagrees with the directories under `src/routes/`;
4. docs or package scripts invoke the banned package-manager commands (the tool rules in `AGENTS.md`), or a `bun run <script>` mention names a script that `package.json` does not define;
5. a rule bullet in `AGENTS.md` carries no `[enforced: lint | check | drift | test | manual]` tag;
6. a commit on the open task branch breaks the Conventional Commits subject contract (`docs/git.md`).

Fix drift by fixing the doc or the code — never by weakening a check. Freshness: every agent doc carries a `verified: <date>` line; when you change a doc's subject files, re-verify it and bump the date.

### Agent-doc style rules

Every agent-facing document in this repo follows these — they make the difference between a doc an LLM can reliably quote and one it paraphrases wrongly:

- Rules as bullet lists, **one fact per line**; prose only where a story is the content (the walkthrough above).
- Inline `file` references instead of "see the barrels" — greppable and unambiguous.
- Stable, greppable headings (`## Known traps`, `## Reverse index`) — drift checks and future agents anchor on them.
- Invariants front-loaded before explanations; tables over prose for enumerations.
- English; German only inside quoted UI strings.
- Every doc opens with a one-line purpose (the question it answers) and carries a `verified: <date>` line.

## Planning documents (GitHub issues)

Feature designs, audits, and fix bundles live as **GitHub issues** — approved designs, **not yet implemented**. One issue per plan (label `plan`, full plan body), one per feature request, one per bug; the status board, decision index, and dependency map live in the pinned „Index: Plans, features & bugs" issue (#21). New plans are filed through the „Plan" issue form (`.github/ISSUE_TEMPLATE/plan.yaml`), which enforces the house format: status/scope header, understanding summary, a normative terminology table (de/en, extending the table above), assumptions & non-goals, a numbered decision log (alternatives + rationale), a per-layer design following the layer cake (storage keys → repository → store → facade → components → routes → messages → docs), edge cases, testing, implementation steps as `- [ ]` task lists that end with `bun run lint && bun run check && bun test`, the code-review standards, and `/simplify`, and a required documentation-impact section.

The issues cross-reference each other (issue cross-references, „Blocked by #N", „Fixes #N" in PRs — typing mode composes with reversed direction; problem cards depend on the Sets session generalization; the statistics page hosts the problem-card section) and explicitly reuse existing precedents (`kk-folders` for small versioned records, `pureMode` for device-local per-deck flags, the `timeQueue` write batching). Loosely scoped future candidates (Audio/TTS, importers, full backup, auto-sync) carry the `future` label — mentioned, not planned; whichever is picked up gets a full plan issue.

The full plan workflow — forms, labels, statuses, the index issue, PR semantics, maintenance triggers — is `docs/plans.md`; the end-to-end task loop, the naming-conventions index and the language policy are `docs/workflow.md`.

## Working rules for agents

The binding rules live in `AGENTS.md`; the short version:

- `bun`/`bunx` only. No new dependencies without permission — afterwards document the license in **both** `src/routes/(docs)/legal/lizenzen/+page.svelte` (it renders the root `CREDITS.md`) and `CREDITS.md`.
- Svelte 5 runes only; explicit `Props` interfaces; no legacy `$:` or `export let`.
- Every user-facing string ships in German **and** English in the same change, via `#messages/locale.svelte`. The terminology table above is normative.
- Respect the layer boundaries — they are lint-enforced. Before handing work over, run `bun run lint`, `bun run check`, `bun test` — and `bun run docs` when documentation changed.
