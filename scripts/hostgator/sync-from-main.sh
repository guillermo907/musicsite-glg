#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"
hostgator_require_clean_tree

if [[ "$(git branch --show-current)" != "codex/deploy-hostgator" ]]; then
  echo "Synchronization stopped: switch to codex/deploy-hostgator first." >&2
  exit 1
fi

echo "Fetching canonical and compatibility branch state..."
git fetch origin --prune
if [[ "$(git rev-parse main)" != "$(git rev-parse origin/main)" ]]; then
  echo "Synchronization stopped: update local main from origin/main first." >&2
  exit 1
fi
if [[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/codex/deploy-hostgator)" ]]; then
  echo "Synchronization stopped: update or push codex/deploy-hostgator first." >&2
  exit 1
fi
if git merge-base --is-ancestor main HEAD; then
  echo "HostGator compatibility branch already contains current main."
  exit 0
fi

echo "Merging main without committing or pushing..."
if ! git merge --no-ff --no-commit main; then
  echo "Resolve the merge conflicts, update PHP parity, then run every HostGator gate." >&2
  exit 1
fi

if ! node scripts/hostgator/check-route-parity.mjs; then
  echo "Main introduced server features that require reviewed PHP mappings before commit." >&2
  exit 1
fi

echo "Merge prepared but not committed or pushed. Review the adapter, run HostGator tests/package/dry-run, then commit explicitly."
