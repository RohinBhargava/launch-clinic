# Rolling back

1. Find the last good release: `forklaunch release list`.
2. Roll back the environment: `forklaunch deploy rollback` (see
   `forklaunch deploy rollback --help` for selecting the environment and
   release), or deploy the previous version again with
   `forklaunch deploy create --release <previous> --environment <env> --region <region>`.
3. Database: a release's migrations stay applied when the code rolls back.
   Every migration since 2026-12 has a `down()`; most changes are additive
   and the previous release runs against the newer schema. When it cannot
   (the release notes say so), revert the migrations of that release first:
   `pnpm --dir src/modules/<service> migrate:down` against the environment's
   database, one step per migration, newest first. Data migrations that
   encrypt a column (for example Migration20261201184904 in cac) decrypt it
   again in `down()`.
4. Note the rollback in the incident record and open a fix as a new release.
