# NSC — Plan workflow (GitHub issues)

How designs, audits and bugs are planned and tracked in this repo: **as GitHub issues, not as files**. Plans never enter git; the repo keeps only reference docs. This page supersedes the former in-repo plan library — the issues migration (#16) moved every plan wholesale into the tracker, and the pinned index issue (#21) replaced the library's navigation tools.

verified: 2026-12-13 (tracker is English-language, per `docs/workflow.md`) — re-verify and bump this date when the tracker conventions change.

## Issue kinds and labels

| Label                                 | Meaning                                             |
| ------------------------------------- | --------------------------------------------------- |
| `plan`                                | a full design plan (the house format below)         |
| `audit`                               | a findings report or a fix bundle built from one    |
| `future`                              | a loosely scoped candidate — mentioned, not planned |
| `bug`, `enhancement`, `documentation` | the issue's kind (GitHub defaults)                  |
| `blocked`                             | waiting on another issue (the body says which)      |
| `index`                               | the pinned status board (currently #21)             |

Title prefixes: „Plan: …", „Bug: …", „Feature: …", „Index: …". Status semantics: **open = approved/planned**; **closed via „Fixes #N" in a PR = implemented/fixed** — there is no separate status field.

## Filing: the YAML issue forms

New issues are filed through the forms in `.github/ISSUE_TEMPLATE/` — never as blank issues. Issues, PRs and comments are written in **English** (quoted German UI strings stay German) — the full language matrix is `docs/workflow.md`:

- `.github/ISSUE_TEMPLATE/plan.yaml` — the „Plan" form; enforces the house format below.
- `.github/ISSUE_TEMPLATE/bug_report.yaml` — repro, expectation, evidence.
- `.github/ISSUE_TEMPLATE/feature_request.yaml` — problem, proposed solution, scope.

Cross-reference issues (`#21`-style); mark ordering constraints as „Blocked by #N"; PRs close issues with „Fixes #N".

## The house plan format

A plan issue carries the full design plan (mirrored from the existing plans; the form's descriptions restate it):

1. **Header** — title, status, date, scope.
2. **Understanding summary** — what exists today, verified against the code.
3. **Terminology table** — de/en; links the normative table in `ARCHITECTURE.md` („Messages & terminology") and lists only genuinely new rows.
4. **Assumptions & non-goals** — what the plan takes as given, and what it explicitly does not do.
5. **Decision log** — numbered `D<n>` rows: decision, alternatives, rationale. Decisions the owner made are marked as such — agents do not relitigate them.
6. **Design** — per layer (core → storage → state → sync/ui → routes → messages), referencing the log.
7. **Edge cases** and **testing** — what `bun test` covers, what is manual; steps end with `bun run lint && bun run check && bun test`.
8. **Implementation steps** — one `- [ ]` checkbox per step, in order; GitHub tracks them natively.
9. **Documentation impact** — required, per the Documentation-impact rule: which docs change when the plan is implemented, or „none" with a reason.

Audits additionally grow **round-based findings**: each audit round appends its verified findings to the issue body instead of rewriting it.

## The index issue (#21)

The pinned „Index: Plans, features & bugs" issue is maintained by hand and carries the three cross-plan tools a fresh agent cannot reconstruct:

- **Status board** — one line per issue: number, state, one-sentence scope.
- **Decision index** — the gist of every plan's decision log; „why is X like this?" starts there.
- **Dependency map** — the known ordering constraints (e.g. problem cards need the Sets session generalization; the statistics page hosts the problem-card section).

When an issue is filed, closed, or re-scoped, update the board.

## Maintenance triggers (event-driven, no calendar)

- **A plan is written** → its terminology section links the `ARCHITECTURE.md` table; the documentation-impact section is filled.
- **A plan is implemented** (merged via „Fixes #N") → the index board flips; the plan's terminology rows flip from `planned` to `shipped` in the `ARCHITECTURE.md` table; the architecture doc gains any new layer, route or storage key.
- **A convention is violated repeatedly** → promote it to an `AGENTS.md` rule; the violation pattern becomes a `scripts/check-docs.ts` check.
- **A session hits a doc gap** → record it as a documentation-debt item in the session's plan or summary; the next docs change fixes it.
- **A new design decision lands** → add its H-index row to `docs/design-h.md`.

Documentation updates **ship with the change that needs them** — merging a plan's implementation includes its docs delta.
