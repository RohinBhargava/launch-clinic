# Contributing

## Commit messages

One subject line, then a blank line, then the body when the change needs one.

- The subject says what the commit does, in the imperative: "Add pagination to
  the denial list", not "Added" or "Adds".
- It starts with a capital letter (or a digit), is at most 100 characters,
  and does not end with a period.
- The body explains why, and anything a reviewer or the next person to touch
  the code needs to know.

The `commit-msg` hook (`.husky/commit-msg`, installed by `pnpm install`) checks
every commit with `scripts/check-commit-message.mjs`, and the
`Pull request title` workflow checks pull request titles, which become the
subject of the squash-merge commit.

## Pull requests

Every change reaches `main` through a pull request reviewed by the code owner
(`.github/CODEOWNERS`) with the `Rust`, `TypeScript`, `Docker`,
`Dependencies` and `Pull request title` checks passing. The rules are kept in
`.github/rulesets/main-branch-protection.json`; `scripts/apply-branch-protection.sh`
applies them and `--check` reports drift.

## Changes with risk

- **Schema changes** are MikroORM migrations with both `up()` and `down()`;
  see `docs/runbooks/database-migrations.md`.
- **New personal, health or payment fields** are classified where the entity
  is defined (`.compliance('pii' | 'phi' | 'pci')`) and declare a retention.
- **A new third party** that receives personal data is added to
  `src/modules/core/vendors.ts` and its client is built through
  `approvedRecipient`.
- **Design decisions** that are hard to reverse get an ADR in `docs/adr/`.
- User-facing changes get a line in `CHANGELOG.md`.
