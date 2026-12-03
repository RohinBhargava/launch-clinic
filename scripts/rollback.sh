#!/usr/bin/env bash
# Rolls an environment back to an earlier release (docs/runbooks/rollback.md).
#
#   scripts/rollback.sh -e <environment> -r <region> [--to <release version>] [--reason "<why>"] [--yes]
#
# Without --to, it rolls back to the release before the one deployed now.
# It shows the plan and asks before doing anything unless --yes is given.
# Database migrations are not reverted here: when a release's notes say its
# schema change is not compatible with the previous code, revert those
# migrations first (`pnpm --dir src/modules/<service> migrate:down`).
set -euo pipefail

env="" region="" to="" reason="rollback" yes=false
while [ $# -gt 0 ]; do
  case "$1" in
    -e|--environment) env="$2"; shift 2 ;;
    -r|--region) region="$2"; shift 2 ;;
    --to) to="$2"; shift 2 ;;
    --reason) reason="$2"; shift 2 ;;
    --yes) yes=true; shift ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done
[ -n "$env" ] && [ -n "$region" ] || { echo "Usage: $0 -e <environment> -r <region> [--to <version>] [--reason <why>] [--yes]" >&2; exit 2; }

root="$(cd "$(dirname "$0")/.." && pwd)"
fl() { forklaunch "$@" ${FORKLAUNCH_ACCOUNT:+--account "$FORKLAUNCH_ACCOUNT"}; }

deployment_json="$(fl deploy info -e "$env" -r "$region" --json -p "$root")"
releases_json="$(fl release list --json -p "$root")"

plan="$(node - "$deployment_json" "$releases_json" "$to" <<'NODE'
const [deploymentText, releasesText, wanted] = process.argv.slice(2);
const pick = (value) => (Array.isArray(value) ? value : value?.items ?? value?.data ?? [value]);
const deployment = pick(JSON.parse(deploymentText))[0] ?? {};
const releases = pick(JSON.parse(releasesText));
const currentId = deployment.releaseId ?? deployment.release?.id;
const currentVersion = deployment.releaseVersion ?? deployment.release?.version;
const ordered = [...releases].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
const index = ordered.findIndex((r) => r.id === currentId || r.version === currentVersion);
const target = wanted
  ? ordered.find((r) => r.version === wanted)
  : index >= 0 ? ordered[index + 1] : undefined;
if (!deployment.id || !target) {
  console.error(`Cannot plan the rollback: deployment ${deployment.id ?? '?'}, current ${currentVersion ?? '?'}, target ${wanted ?? 'previous'} not found`);
  process.exit(1);
}
console.log([deployment.id, currentVersion ?? currentId, target.id, target.version].join('\t'));
NODE
)"
IFS=$'\t' read -r deployment_id current target_id target_version <<<"$plan"

echo "Environment $env/$region: deployment $deployment_id runs $current; roll back to $target_version."
if ! $yes; then
  read -r -p "Proceed? [y/N] " answer
  [ "$answer" = "y" ] || [ "$answer" = "Y" ] || { echo "Nothing changed."; exit 1; }
fi
fl deploy rollback --deployment "$deployment_id" --target-release "$target_id" --reason "$reason"
echo "Rollback requested. Follow it with: forklaunch deploy logs -e $env -r $region"
