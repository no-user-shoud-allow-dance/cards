# NSC — Git guide

How commits, branches, PRs and releases work in this repo — and the blast-radius rules an agent must never improvise. This is a **fresh system, designed as of issue #15**: the old history below the switchover stays untouched; the rules apply from the switchover on.

verified: 2026-12-13 (tracker is English-language, per `docs/workflow.md`) — re-verify and bump this date when the workflow changes.

## Integration history

- `main` is the only long-lived branch; every PR lands as a **merge commit with a normative subject**: `merge: pull request #N from <owner>/<branch>` — lowercase, conventional-typed. GitHub's pre-filled „Merge pull request #N …" subject gets edited to this shape.
- The first-parent history (`git log --first-parent main`) is the linear integration line — one merge per change. The full graph keeps each task branch's granular commits: better bisect granularity than squash, which discards them.
- `merge` is a reserved Conventional Commit type: integration markers, never hand-made commits.

## Short-lived typed branches

- Branches are named `<type>/<topic>`, mirroring Conventional Commit types and the plan they implement: `feat/feature-sets`, `fix/better-frontend-item-6`, `docs/architecture`, `chore/deps-update`.
- Lifetime is measured in days. Rebase onto `main` before merge; delete after merge.
- Branches are disposable: when one goes sideways, start a fresh branch from `main` instead of performing history surgery on it.

## Conventional Commits as the contract

- Task-branch commits use full-spec types — `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert` — plus the integration type `merge` above. Imperative subject, ≤ 72 characters; the body explains _why_ and references the plan issue number.
- This is the zero-dependency seam for future release automation — `feat` → minor, `fix` → patch, `!` / `BREAKING CHANGE:` → major; `merge` subjects are ignored by release tooling (integration markers, not changes). No tooling is adopted now.
- Machine-checked: `bun run docs` lints the subjects of the commits on the open task branch (`git log main..HEAD`) — non-conforming subjects fail the check. Commits below the switchover are exempt.

## PR flow

1. Draft the PR early; keep PRs small — one plan step-batch each, reviewable in one sitting.
2. Issues and PRs are written in **English** (quoted German UI strings stay German) — the full language matrix is `docs/workflow.md`.
3. CI must be green: `bun run lint && bun run check && bun test` (plus `bun run docs` when documentation changed).
4. PR description: what and why, plan issue link, verification output, the filled documentation-impact section of the plan.
5. Review, then merge with the normative merge-commit subject. Delete the branch afterwards.
6. Close the loop: „Fixes #N" in the PR body flips the plan issue to implemented; the pinned index issue (#21) board gets its update; the plan's documentation-impact items ship with the merge.

## Releases

- Semantic-version tags on `main` (`vX.Y.Z`) with a `chore(release): vX.Y.Z` commit.
- Each release assembles its changelog entry from the conventional commits since the last tag — `merge` subjects are skipped. The changelog file ships with the first release; by hand now, toolable later because the subjects are a contract.
- Versions are deliberate: the app's migration gate treats them as data.

## Before any mutation

- Inspect first: `git status`, `git diff`, `git log` — know what is dirty and whose it is.
- Never revert or discard uncommitted work that is not yours. Work around unrelated dirty files; do not clean them.

## Blast radius (non-negotiable)

- `main` receives no direct pushes, ever.
- Push at most once per session per task branch.
- Force only as `--force-with-lease`, only on your own task branch, only after a rebase, and only with the user told.
- `reset --hard`, `clean -fd`, `stash drop` never without explicit authorization.

## Repo quirks

- The primary checkout lives under `/mnt/c/…` (WSL): I/O is slow — avoid churning mass `git status`/`git diff` in loops; run the heavy commands from a native-filesystem worktree when one is available.
- `bun.lock` changes only via `bun add` / `bun update` — never hand-edit it.
- `.svelte-kit/` and other build artifacts stay gitignored.

## One-time repo switchover (operating procedure — server-side, not agent work)

This is the procedure that turns the rules above into the repo's enforced settings. It is executed once by the owner on GitHub; agents document it, never run it:

1. Repository settings → merge methods: **merge commits only** — squash and rebase disabled.
2. Branch protection on `main`: CI green required, direct pushes forbidden.
3. The first PR under the new rules lands with the normative merge-commit subject; everything below it stays as it is.
