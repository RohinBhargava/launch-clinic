#!/usr/bin/env bash
# Applies .github/rulesets/main-branch-protection.json to the GitHub
# repository (creates the ruleset, or updates it when one with the same name
# exists). Needs the GitHub CLI signed in as a repository admin.
#
#   scripts/apply-branch-protection.sh [owner/repo]
#   scripts/apply-branch-protection.sh --check [owner/repo]   exit 1 when the live ruleset differs
set -euo pipefail

check=false
if [ "${1:-}" = "--check" ]; then check=true; shift; fi
repo="${1:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
file="$(cd "$(dirname "$0")/.." && pwd)/.github/rulesets/main-branch-protection.json"
name="$(node -e "console.log(require('$file').name)")"

existing="$(gh api "repos/$repo/rulesets" --jq ".[] | select(.name == \"$name\") | .id" || true)"

if $check; then
  if [ -z "$existing" ]; then
    echo "No ruleset named '$name' on $repo" >&2
    exit 1
  fi
  live="$(gh api "repos/$repo/rulesets/$existing" --jq '{enforcement, conditions, rules}')"
  want="$(node -e "const r=require('$file');console.log(JSON.stringify({enforcement:r.enforcement,conditions:r.conditions,rules:r.rules}))")"
  if [ "$(echo "$live" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(JSON.parse(s))))')" != "$want" ]; then
    echo "Ruleset '$name' on $repo differs from $file" >&2
    exit 1
  fi
  echo "Ruleset '$name' on $repo matches $file"
  exit 0
fi

if [ -n "$existing" ]; then
  gh api -X PUT "repos/$repo/rulesets/$existing" --input "$file" >/dev/null
  echo "Updated ruleset '$name' on $repo"
else
  gh api -X POST "repos/$repo/rulesets" --input "$file" >/dev/null
  echo "Created ruleset '$name' on $repo"
fi
