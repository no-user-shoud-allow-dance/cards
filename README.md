# NSC

NSC is a local-first flashcard app for vocabulary learning — Latin, Ancient Greek, English — built on the Leitner spaced-repetition system. Everything lives in your browser: decks, per-card learning state, settings. There are no accounts; the only server is a pseudonymized, encrypted share-link endpoint for handing a deck to another device. Built with SvelteKit, Svelte 5 (runes), TypeScript and Vite, on Bun.

- **Try it / read the manual:** the deployed app and its German documentation chapters — `https://cards-three-beta-66.vercel.app/docs`
- **Report or plan work:** the issue tracker — the pinned index issue [#21](https://github.com/no-user-shoud-allow-dance/cards/issues/21) is the status board for plans, features and bugs.
- **For contributors and coding agents:** [`AGENTS.md`](AGENTS.md) is the entry point (binding working rules + a task playbook). The reference docs behind it: [`ARCHITECTURE.md`](ARCHITECTURE.md) (where code lives, normative terminology), [`docs/domain.md`](docs/domain.md) (what the concepts mean), [`docs/git.md`](docs/git.md) (commits, branches, PRs), [`docs/plans.md`](docs/plans.md) (the plan workflow), [`docs/design-h.md`](docs/design-h.md) (the design language, H1–H18).

## Quick start

Requires [Bun](https://bun.sh) — the only package/runtime tool this repo uses.

```bash
bun install
bun dev
```

Verify a change before handing it over:

```bash
bun run lint && bun run check && bun test
```

License: [MIT](LICENSE.md). Third-party licenses: [CREDITS.md](CREDITS.md).
