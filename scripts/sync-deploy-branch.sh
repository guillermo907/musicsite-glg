#!/usr/bin/env bash

set -euo pipefail

target_branch="${1:-}"
mode="${2:-}"

case "$target_branch" in
  codex/deploy-vercel|codex/deploy-oracle)
    ;;
  *)
    echo "Usage: $0 codex/deploy-vercel|codex/deploy-oracle [--dry-run]" >&2
    exit 2
    ;;
esac

if [[ -n "$mode" && "$mode" != "--dry-run" ]]; then
  echo "Unknown option: $mode" >&2
  exit 2
fi

repo_root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "Run this command from inside the Guillermo Lopez Guitar repository." >&2
  exit 1
}
cd "$repo_root"

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Deployment stopped: commit or stash the current changes first." >&2
  git status --short >&2
  exit 1
fi

starting_branch="$(git branch --show-current)"
if [[ -z "$starting_branch" ]]; then
  echo "Deployment stopped: detached HEAD is not supported." >&2
  exit 1
fi

restore_starting_branch() {
  local current_branch
  current_branch="$(git branch --show-current)"
  if [[ -n "$current_branch" && "$current_branch" != "$starting_branch" ]]; then
    git switch --quiet "$starting_branch" || true
  fi
}
trap restore_starting_branch EXIT

if [[ "$mode" == "--dry-run" ]]; then
  git show-ref --verify --quiet refs/heads/main
  git show-ref --verify --quiet "refs/heads/$target_branch"
  echo "Dry run passed: main can be synchronized to $target_branch."
  exit 0
fi

echo "Refreshing GitHub branch information..."
git fetch origin --prune

git switch --quiet main
git pull --ff-only origin main

if [[ "$(git rev-parse main)" != "$(git rev-parse origin/main)" ]]; then
  echo "Deployment stopped: push main to GitHub before deploying." >&2
  exit 1
fi

git switch --quiet "$target_branch"
git pull --ff-only origin "$target_branch"
git merge --ff-only main
git push origin "$target_branch"

echo "Deployment branch updated: $target_branch"
