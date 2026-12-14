# AGENTS

NSC is a local-first flashcard app for vocabulary learning with the Leitner spaced-repetition system. SvelteKit + Svelte 5 (runes) + TypeScript strict + Vite + Bun. All learning data lives in the browser; the only server is a pseudonymized share-link KV endpoint.

**Verification line — run before handing anything over:** `bun run lint && bun run check && bun test`, plus `bun run docs` when you touched documentation.

## Task playbook

One entry point, progressive disclosure: a typical task must be solvable from this file plus **at most two linked documents** (the stranger-test budget). If you need to open more, the routing failed — fix the playbook, not the agent.

| Task                                                       | Read first                                                                    |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Any work                                                   | this file + the verification line above                                       |
| New feature / behavior change                              | pinned index issue #21 (`gh issue view`) → the relevant plan + dependency map |
| Any user-facing string                                     | `ARCHITECTURE.md` — the normative terminology table                           |
| Core/storage/state changes                                 | `ARCHITECTURE.md` (map, walkthrough, reverse index, traps)                    |
| Card/slug/progress semantics                               | `docs/domain.md`                                                              |
| „Why is X like this?"                                      | index issue #21 — the decision index                                          |
| Commits, branches, PRs, recovery                           | `docs/git.md`                                                                 |
| Styling / new UI                                           | `docs/design-h.md` + the tokens in `src/app.pcss`                             |
| Planning or filing a change                                | `docs/plans.md`                                                               |
| Changing documentation                                     | `ARCHITECTURE.md` — „Documentation & drift checks"                            |
| The full task loop / naming conventions / tracker language | `docs/workflow.md`                                                            |

## Rules

- **Tools.**
  Stick to `bun`. `npx` and `npm` are off-limits: they can silently break things. Use `bunx` and `bun` instead. [enforced: drift]

- **Languages**
  All user-facing strings (labels, buttons, notes, errors, confirmations) ship in **German (default) and English**: every string is added to both locales (`src/messages/languages/de.ts` and `src/messages/languages/en.ts`, typed by the shared `Messages` interface in `src/messages/messages.ts`) in the same change, and import sites use the reactive accessor `#messages/locale.svelte`. Code comments and identifiers stay **English**. Legal pages (impressum/datenschutz/lizenzen) and docs chapters stay German-only. The tracker — issues, PRs, comments, the #21 board — is written in **English** (quoted German UI strings stay German); the full language matrix is `docs/workflow.md`. [enforced: manual]

- **Dependencies.**
  No new dependencies without permission. Ask first.
  Once approved: `bun add <package>` (`-d` for dev-only), then document the license in **both** `src/routes/(docs)/legal/lizenzen/+page.svelte` (it renders the root `CREDITS.md`) and `CREDITS.md` (append at end). Each entry needs: package name, short German description, project URL, verbatim license text. Keep both files in sync. [enforced: manual]

## Svelte 5

- Runes only: `$state`, `$derived`, `$effect`, `$props`. No legacy `$:` or `export let`. [enforced: check]
- Props: `let { … } = $props()` with an explicit `Props` interface. [enforced: check]

## Architecture

- **One dependency direction:** `core` → `storage` → `state` → `sync`/`ui` → `routes`. Never import against it. Routes import lib code only via `src/lib/index.ts` (`#lib`), never `#lib/<subpath>`. [enforced: lint]
- **`src/lib/core/` is pure:** functions and types only. No DOM, no Svelte, no stores, no fetch. [enforced: lint]
- **Markdown stays in L0.** Raw deck markdown lives only in storage, wire payloads, and the editor textarea (`getRaw`/`putRaw`, the single exception). Everything else works on the `DeckDocument` JSON model. Never parse markdown elsewhere. [enforced: lint]
- **Errors are codes.** `core` throws typed `NscError`s (`error.code`). German sentences live only in `src/messages/languages/de.ts`. The UI catches once at the boundary and maps code → message. Never hard-code German strings in core/sync logic. [enforced: check]
- **Branded types carry invariants.** One branded type (`CardId`, `DeckHash`, `Slug`, `Box`, `EpochMs`, …) means exactly one checked constructor. Plain primitives only at the edges. [enforced: manual]
- **Persistence is a capability, not a location.** Everything above `src/lib/storage/` sees only repository interfaces. Never branch on the engine. `src/lib/storage/detect.ts` decides IndexedDB vs. localStorage vs. memory. [enforced: manual]
- **UI wording is normative.** Use exactly the German terms from the terminology table in `ARCHITECTURE.md` („Messages & terminology"). No synonyms per concept. [enforced: drift]

## Styling

- All colors, radii, shadows, and transitions come from CSS variables in `src/app.pcss` (`--surface`, `--border`, `--radius-lg`, `--shadow-card`, `--primary`, …). Never hardcode hex colors. [enforced: manual]
- Component-scoped `<style>` blocks. `:global()` only to target child component classes. [enforced: manual]
- Nesting through `&`: express selector families inside parents (`&:hover`, `&.modifier`, `& .child`, `& > .child`). Keep a selector flat only when nesting would visibly re-order the cascade against same-property siblings. [enforced: manual]
- Mobile-first. Shared breakpoint: `@media (max-width: 540px)`. [enforced: manual]

## Code Review Standards

After completing any implementation, review the code for:

- Functions longer than 30 lines (likely doing too much) [enforced: manual]
- Logic duplicated more than twice (extract to utility) [enforced: manual]
- Any `any` type usage in TypeScript (replace with real types) [enforced: manual]
- Components with more than 3 props that could be grouped into an object [enforced: manual]
- Missing error handling on async operations [enforced: manual]

Run `/simplify` before presenting code to the user; runtimes without that command make an equivalent simplification pass over the diff.

## Workflow

Work on a short-lived typed branch (`feat/<topic>`, `fix/<topic>`, `docs/<topic>`); `main` takes merge commits only, via a PR whose subject is `merge: pull request #N from <owner>/<branch>`; task commits are Conventional Commits. Blast radius, recovery and the one-time switchover: `docs/git.md`.
