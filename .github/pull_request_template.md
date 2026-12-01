## What and why

<!-- What changes, and the problem it solves. Link the issue if there is one. -->

## How it was tested

- [ ] Unit / module tests (`pnpm --dir src/modules run test`, `cargo test --workspace`)
- [ ] Builds (`pnpm run build`, `pnpm --dir apps/web build`)
- [ ] Ran it locally (`./dev.sh`) and exercised the changed flow
- [ ] `forklaunch score --offline --path .` shows no new findings

## Risk

- Data: <!-- migrations? Is each reversible (down()) or is the forward fix written down? -->
- Security / privacy: <!-- new personal, health or payment fields classified? new third party added to core/vendors.ts? -->
- Rollback: <!-- how to undo this in production (see docs/runbooks/rollback.md) -->
