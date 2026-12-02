# Releasing

Releases are versioned with semantic versions (`MAJOR.MINOR.PATCH`) and cut
from `main` only. The `Release` workflow (`.github/workflows/release.yml`,
run by hand with the version) does steps 2–4: it cuts the release, deploys it
to `staging`, then waits for the `production` environment's required
reviewers before deploying to production.

1. Move the `Unreleased` section of `CHANGELOG.md` under the new version and
   merge that pull request.
2. Cut the release from a clean checkout of `main`:
   `forklaunch release create --version <version> --local --yes --notes "<summary>"`.
   The release is immutable; a fix is a new version.
3. Deploy to `staging` first and check it:
   `forklaunch deploy create --release <version> --environment staging --region <region>`,
   then the smoke checks below.
4. Deploy the same version to production (`demo` for the public demo). The
   production environment requires a second person's approval
   (`forklaunch deploy approvals`); see USER-ACTIONS.md for turning that on.
5. Tag the commit: `git tag v<version> && git push origin v<version>`.

Smoke checks after each deploy: sign in with a demo account, open a visit,
get an estimate, run a coding check, and see the service versions in each
service's startup log.

If anything is wrong, roll back (`rollback.md`).
