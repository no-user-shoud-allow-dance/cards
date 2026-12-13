# NSC — Architecture

NSC is a local-first flashcard app for vocabulary learning (Latin, Ancient Greek, English) built on the Leitner spaced-repetition system. All learning data — decks, per-card learning state, settings — lives in the user's browser; there are no accounts. The only server is a pseudonymized, encrypted share-link KV endpoint.

This is the architectural map for agents working on the codebase. It complements `AGENTS.md` (the binding working rules). Two places in the code point at this file:

- `eslint.config.ts` enforces the import boundaries described in [Layers](#layers--dependency-direction).
- `src/messages/messages.ts` refers to the [terminology table](#messages--terminology) below.

## Stack

| Area         | Choice                                                                                          |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Framework    | SvelteKit 3 + Svelte 5 (runes only)                                                             |
| Language     | TypeScript, `strict`                                                                            |
| Build        | Vite 8; Bun is the only package/runtime tool (`bun`, `bunx` — never `npm`/`npx`)                |
| Deploy       | Vercel (`@sveltejs/adapter-vercel`)                                                             |
| Server data  | Upstash Redis over plain `fetch` (share links only)                                             |
| Docs         | mdsvex (`.svx` chapters; extensions `.svelte.md`, `.md`, `.svx`; German-only content)           |
| CSS          | PostCSS (nesting, simple-vars, each, color functions); design tokens in `src/app.pcss`          |
| Runtime deps | `peerjs` (device sync), `qr-code-styling` (QR codes), `detectincognitojs` (private-mode detect) |

There is **no `svelte.config.js`**: the SvelteKit options — adapter, mdsvex preprocessing, extensions, forced runes mode (except libraries in `node_modules`) — live in `vite.config.ts`.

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
- **Impressum**: `IMPRESSUM_NAME/STREET/ZIP/CITY/COUNTRY/EMAIL`, rendered server-side by the legal pages.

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

| Type                                                 | Where constructed                                                    | Meaning                                                             |
| ---------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `CardId`                                             | `core/deck/ids.ts`                                                   | 16-hex content hash of one card                                     |
| `DeckHash`                                           | `core/deck/hash.ts`                                                  | 16-hex FNV-1a deck hash — sync identity                             |
| `Slug`                                               | `core/deck/identity.ts`, `storage/schema.ts`                         | deck id: content hash + 4-char random suffix                        |
| `Box`                                                | `core/learning/leitner.ts`                                           | Leitner box `0..BOX_COUNT` (= 6); only `makeBox`/`promote`/`demote` |
| `EpochMs`                                            | `core/primitives.ts`                                                 | validated timestamp                                                 |
| `FolderName`, `DeckTitle`, `ShareKey`, `RawMarkdown` | `core/deck/identity.ts`, `core/share/links.ts`, `core/deck/parse.ts` | validated identity / wire strings                                   |

Leitner specifics: `BOX_COUNT = 6`; box 6 counts as learned („Gelernt"); UI labels are Roman numerals (`BOX_ROMANS`); cards without state count as box 1.

## Module map

```
src/
├── lib/                     # the domain, below the UI
│   ├── core/                # PURE domain: no DOM/Svelte/fetch — functions & types only
│   │   ├── deck/            # document (L1), parse, serialize, identity, ids, hash,
│   │   │                    #   inline (styles), hints, normalize, editor, format, highlight
│   │   ├── learning/        # leitner (boxes), state (DeckState/CardState),
│   │   │                    #   session (cram state machine), stats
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
│   │                        #   flows (draftFlow, handoffFlow), studyActions, display, print
│   ├── composables/         # useCramSession, useOverviewSession, useCardActions,
│   │                        #   useStudyTime, useMediaQuery
│   ├── shared/ui/           # primitives: Button, Card, Dialog, Toast, TextInput, Spinner, …
│   ├── layout/              # AppHeader/Footer, Breadcrumbs, ToastHost, DialogHost,
│   │                        #   PrivacyToast, ImpersistentToast
│   ├── home/ decks/ learning/ print/ sharing/ sync/   # feature components
│   └── docs/                # chapters/*.svx (German-only) + chapters.ts registry
├── routes/                  # see Routing
├── service-worker/          # announce-and-confirm update flow
├── app.pcss                 # design tokens: type system, colors, radii, shadows
└── env.ts                   # explicit env var declarations
```

Not code: `static/` (icons, `decks/barebones-deck.md` + `sample-deck.md`, marketing, robots.txt), `tests/`, and `.vibe/` (vendored agent skills — lint-ignored).

## Storage: a capability, not a location

- Everything above `storage/` sees only the `KeyValueEngine` interface and repository interfaces. No store, component, or route can tell which backend answered.
- `storage/detect.ts` is the one place that picks backends:
    - `largeEngine()` — deck records (large, rarely written): IndexedDB → localStorage → sessionStorage → memory.
    - `smallEngine()` — per-answer records (learning state, settings): localStorage → IndexedDB → sessionStorage → memory.
    - Worst case is `memoryEngine()` — the UI then shows the explicit data-loss notice.
- All keys live in the central `STORAGE` map (`storage/keys.ts`): localStorage `kk-settings` / `kk-folders`, record prefixes `kk-deck:` / `kk-state:` / `kk-recovery:`, sessionStorage keys (draft + import hand-off), probe keys. Never write a key literal anywhere else; `isAppLocalKey()` enables targeted clears instead of `clear()`.
- Deck records (`storage/schema.ts`): `{ slug, createdAt, payload }` with `payload = base64url(gzip(markdown))` — L0 handled only inside storage.
- Corrupt records are quarantined under `kk-recovery:<uuid>` (`stashForRecovery`) and the original key deleted: one bad record never breaks loading, and the data stays recoverable.
- `storage/impersistent.ts` detects incognito/blocked storage (via `detectincognitojs`) so the UI can warn about data loss.

## Repositories & state stores

Repositories (one per aggregate; interface convention `get / list / put / remove` + passthroughs):

- `decksRepository` — deck entries on `largeEngine`; owns the `getRaw`/`putRaw` markdown exception.
- `stateRepository` — per-deck `DeckState` on `smallEngine`: per-`CardId` `CardState` (box, lapses, lastReviewed, overviewDone), streak, study time (study time is local-only — it is not part of wire payloads).
- `settingsRepository` — one versioned `kk-settings` record (locale, theme, print options, …).
- `foldersRepository` — one versioned `kk-folders` record (home-page folder sections).

State stores are Svelte 5 runes modules (`.svelte.ts`): `deckStore`, `learningStore`, `settingsStore`, `foldersStore`, plus session-only `dialogStore` (one dialog at a time; `open()` resolves with confirm/cancel) and `toastStore` (maps `ErrorCode` → text). `deckStore`/`learningStore` are deliberately not re-exported by the barrel: the UI works on the `decks` facade and compiled deck views (`components/model`), never on stores or records.

## Sync & sharing

Link kinds — the path letter is the only version tag; bodies are unversioned (`core/share/links.ts`):

| Route           | Kind     | Payload                             |
| --------------- | -------- | ----------------------------------- |
| `/c/{payload}`  | content  | one deck's markdown                 |
| `/p/{payload}`  | progress | one deck's learning state           |
| `/t/{payload}`  | together | deck + progress                     |
| `/s/{peerId}`   | sync     | PeerJS pairing id                   |
| `/k/{id}.{key}` | server   | encrypted server link (AES-256-GCM) |

- Wire codec (`core/share/codec/`): `JSON → utf8 → gzip → base64url`, no padding, implemented without `atob`/`btoa` so the pure core runs under Bun tests. Incoming payloads are size-capped (gzip-bomb guard).
- Server links (`/k`): the markdown is encrypted **client-side** — ciphertext = `base64url("k1" ‖ nonce(12) ‖ AES-256-GCM(gzip(markdown)) ‖ tag)`; the 256-bit key lives only in the URL path and never reaches the server.
- Device sync (PeerJS, `sync/peer.ts`): host/join via `/s/{peerId}` links, with an explicit consent dialog before connecting; the full-sync package travels as one plain JSON string over the data channel (no gzip/base64 there). `sync/merge.ts` merges by `DeckHash`/`CardId` — new decks are added, card states merged.
- Every share/sync link resolves through the `(protocols)` routes: `components/model/handoffFlow.ts` decodes once, writes a sessionStorage hand-off record, and redirects to the consuming flow. No consumer route parses URLs or anchors — one input source.

## Server: one endpoint pair, privacy-first

- `POST /api/share` — body `{ ciphertext }`; stores under a fresh 128-bit id (22-char base64url), returns `{ id }`. Ciphertext capped at ~4 MB; 5 uploads per IP per hour.
- `GET /api/share/{id}` — returns ciphertext + meta (createdAt, size, downloads); 100 downloads per IP per hour; 404 once expired.
- Records: `share:{id}` + `share:{id}:meta`, TTL **2 days**. There is no delete endpoint — links simply expire. All server keys are defined once in `server/keys.ts`.
- Rate limiting stores only `HMAC-SHA256(IP)`, keyed with the KV token (DSGVO pseudonymization; raw IPs never land in Redis); hour buckets expire after one hour.
- The API speaks English on the wire: stable `error` codes (`bad_request`, `rate_limited`, `unavailable`, `not_found`, `server_error`) plus an English `message`. The client maps code → German via `readApiError` (`sync/serverShare.ts`).
- Upstash access is a minimal REST client on plain `fetch` (`server/kv.ts`); no npm KV SDK. Without env vars, `kvConfig()` is `null` → server links report „not configured".

## Messages & terminology

- Every user-facing string exists in exactly one place per locale: `src/messages/languages/de.ts` / `en.ts`, both typed as `Messages` (`src/messages/messages.ts`). `tests/messages.test.ts` deep-compares the locales, so a string added to one locale is a failing test until the other matches. Known gap: the audit in the „Better frontend" plan issue (#11, item 10) lists dozens of hardcoded German literals that bypass this system — the sweep is planned there, not yet done.
- Import the reactive accessor `#messages/locale.svelte` (stable section facades like `UI`, `SYNC`, `SHARE` over a `$state` locale) — never a language file directly; static imports cannot react to a language switch.
- Errors: exhaustive `Record<ErrorCode, string>` tables — a code without a message is a compile error. German sentences never live in core/sync logic; the UI catches once at the boundary and maps code → text.
- The German UI terms are **normative** — no synonyms per concept:

| Concept                 | German UI term (normative)                                  |
| ----------------------- | ----------------------------------------------------------- |
| deck                    | Stapel                                                      |
| card / front / back     | Karte / Vorderseite / Rückseite                             |
| Leitner box             | Box (Roman numerals; box 6 = „Gelernt")                     |
| cram session            | Lernrunde                                                   |
| overview mode           | Überblick                                                   |
| folder / special folder | Ordner / Spezial-Ordner (Prefix „#")                        |
| hint / context / tags   | Hinweis / Kontext / Tags                                    |
| deck type               | Stapeltyp (Latein / Altgriechisch / Englisch)               |
| lapse / streak          | Fehler / Serie                                              |
| pure mode               | Pur-Modus                                                   |
| moon (hide a card)      | Schlafen legen / Aufwecken, Mond-Box                        |
| continue learning       | Weiter lernen                                               |
| pin / unpin             | Anheften / Lösen                                            |
| draft                   | Entwurf (`Draft-n`)                                         |
| pairing (host / join)   | Geräte koppeln (Host / Beitreten)                           |
| server link / sync      | Server-Link / Synchronisieren                               |
| editor source / preview | Markdown / Vorschau                                         |
| format action           | Formatieren                                                 |
| print fields            | Nr., Karte, Vorderseite, Rückseite, Kontext, Bild, Lernfeld |

## Routing

Groups under `src/routes/` (layout groups, not URL segments):

| Group          | Contents                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `/`            | home: folder sections, continue-learning, create/docs cards                                                                      |
| `(deck)/`      | `/deck                                                                                                                           | cram | overview | edit | draft                                               | export | print/[slug]`— the group layout provides the typed`data.slug` |
| `(io)/`        | `/create`, `/import`, `/upload`                                                                                                  |
| `(protocols)/` | `/c                                                                                                                              | p    | t        | s    | k/…` link landings: decode once, hand off, redirect |
| `(docs)/`      | `/docs` (7 mdsvex chapters, German-only), `/legal/*` (impressum SSR from env, datenschutz, lizenzen), `/sitemap` — opts into SSR |
| `(dynamic)/`   | favicon / apple-touch-icon / `site.webmanifest` endpoints generated on the fly (`src/lib/dynamic`, sharp)                        |
| `api/share/`   | the KV endpoints (see above)                                                                                                     |
| top level      | `/account`, `/migrate`, `/offline`, `+error.svelte`                                                                              |

`components/model/route.svelte.ts` is the single route classifier (`RouteKind`), derived from `$app/state` — everything that branches on the current route derives from it.

## Styling

- All colors, radii, shadows, transitions, and the type system (`--font-*` roles, `--fs-1..8` scale) are CSS variables in `src/app.pcss`. Never hardcode hex values.
- Component-scoped `<style>` blocks; `:global()` only to target child component classes; selector families nested through `&`; mobile-first, shared breakpoint `@media (max-width: 540px)`.

## Tests

`bun test` runs `tests/`, which mirrors the layers: `deck`, `learning`, `share`, `sync`, `folders`, `errors`, `primitives`, `migration`, `messages` (de/en parity), `components`. Core's purity is what makes it directly testable under Bun without a DOM.

## Planning documents (GitHub issues)

Feature designs, audits, and fix bundles live as **GitHub issues** — approved designs, **not yet implemented**. One issue per plan (label `plan`, full plan body), one per feature request, one per bug; the status board, decision index, and dependency map live in the pinned „Index: Plans, features & bugs" issue (#21). New plans are filed through the „Plan" issue form (`.github/ISSUE_TEMPLATE/plan.yaml`), which enforces the house format: status/scope header, understanding summary, a normative terminology table (de/en, extending the table above), assumptions & non-goals, a numbered decision log (alternatives + rationale), a per-layer design following the layer cake (storage keys → repository → store → facade → components → routes → messages → docs), edge cases, testing, implementation steps as `- [ ]` task lists that end with `bun run lint && bun run check && bun test`, the code-review standards, and `/simplify`, and a required documentation-impact section.

The issues cross-reference each other (`#N`, „Blocked by #N", „Fixes #N" in PRs — typing mode composes with reversed direction; problem cards depend on the Sets session generalization; the statistics page hosts the problem-card section) and explicitly reuse existing precedents (`kk-folders` for small versioned records, `pureMode` for device-local per-deck flags, the `timeQueue` write batching). Loosely scoped future candidates (Audio/TTS, importers, full backup, auto-sync) carry the `future` label — mentioned, not planned; whichever is picked up gets a full plan issue.

## Working rules for agents

The binding rules live in `AGENTS.md`; the short version:

- `bun`/`bunx` only. No new dependencies without permission — afterwards document the license in **both** `src/routes/(docs)/legal/lizenzen.md` and `CREDITS.md`.
- Svelte 5 runes only; explicit `Props` interfaces; no legacy `$:` or `export let`.
- Every user-facing string ships in German **and** English in the same change, via `#messages/locale.svelte`. The terminology table above is normative.
- Respect the layer boundaries — they are lint-enforced. Before handing work over, run `bun run lint`, `bun run check`, and `bun test`.
