# NSC — Agent workflow

How a task runs end-to-end, from idea to merged PR and closed issue. The mechanics live in the linked documents — this page is the index that walks the loop; the playbook in `AGENTS.md` routes by question.

verified: 2026-12-13 — re-verify and bump this date when the loop changes.

## The loop

1. **Idea / discussion** — loose candidates are `future` issues; a concrete change gets a plan (`docs/plans.md`).
2. **File the right issue via the right form** — YAML forms in `.github/ISSUE_TEMPLATE/`, never blank issues (`docs/plans.md` §Filing).
3. **Plan issue in the house format** — header, understanding summary, terminology, decisions, design, steps (`docs/plans.md` §The house plan format).
4. **Approval** — open = approved/planned; the owner's decisions are marked in the decision log, agents do not relitigate them.
5. **Typed branch** — `<type>/<topic>`, short-lived, from current `main` (`docs/git.md` §Short-lived typed branches).
6. **Implement with the plan's checkboxes** — follow the layer order; update the issue's `- [ ]` boxes as steps finish.
7. **Verification line** — `bun run lint && bun run check && bun test`, plus `bun run docs` when documentation changed (`AGENTS.md`).
8. **PR from the template** — small, CI green, „Fixes #N" in the body (`docs/git.md` §PR flow).
9. **Review + normative merge subject** — `merge: pull request #N from <owner>/<branch>` (`docs/git.md` §Integration history).
10. **Close the loop** — the issue flips to implemented; the #21 board row updates; the plan's terminology rows flip to `shipped` in `ARCHITECTURE.md`; the docs delta ships with the merge (`docs/plans.md` §Maintenance triggers).

## Naming conventions

The authoritative sections are linked — one fact, one place; never restate them here.

| What                                                           | Rule lives in                                         |
| -------------------------------------------------------------- | ----------------------------------------------------- |
| Branch names `<type>/<topic>`                                  | `docs/git.md` — §Short-lived typed branches           |
| Commit subjects (Conventional Commits, imperative, ≤ 72 chars) | `docs/git.md` — §Conventional Commits as the contract |
| Merge-commit subjects                                          | `docs/git.md` — §Integration history                  |
| PR subjects (Conventional Commit subjects, ≤ 72 chars)         | `docs/git.md` — §Conventional Commits as the contract |
| Issue title prefixes + labels                                  | `docs/plans.md` — §Issue kinds and labels             |
| File/component layout                                          | `ARCHITECTURE.md` — the module map                    |
| Component files (PascalCase, in `src/components/<domain>/`)    | documented here                                       |
| Stores (`*.svelte.ts`)                                         | documented here                                       |
| Storage keys (`kk-*`)                                          | documented here                                       |

## Language policy

| Content                                               | Language                                           |
| ----------------------------------------------------- | -------------------------------------------------- |
| Tracker — issues, PRs, comments, the #21 board        | **English**                                        |
| Agent docs (`AGENTS.md`, `ARCHITECTURE.md`, `docs/*`) | **English**                                        |
| Code comments and identifiers                         | **English**                                        |
| UI strings                                            | **German + English** via `#messages/locale.svelte` |
| User `/docs` chapters + legal pages                   | **German-only**                                    |

Quoted German UI strings inside English prose stay German — the doc style rule: German only inside quoted UI strings. Enforcement is manual: `scripts/check-docs.ts` reads the repo only, GitHub content is out of its reach.
