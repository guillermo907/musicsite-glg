#!/usr/bin/env bash

set -euo pipefail

hostgator_repo_root() {
  git rev-parse --show-toplevel 2>/dev/null || {
    echo "Run this command from inside the Guillermo Lopez Guitar repository." >&2
    exit 1
  }
}

hostgator_load_env() {
  local env_file="${HOSTGATOR_ENV_FILE:-.env.hostgator}"
  if [[ -f "$env_file" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$env_file"
    set +a
  fi
}

hostgator_require_command() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing required command: $1" >&2
    exit 1
  }
}

hostgator_require_clean_tree() {
  if [[ -n "$(git status --porcelain)" ]]; then
    echo "Deployment stopped: commit or stash the current changes first." >&2
    git status --short >&2
    exit 1
  fi
}

hostgator_validate_remote_path() {
  local label="$1"
  local path="$2"
  if [[ ! "$path" =~ ^/[A-Za-z0-9._/-]+$ ]] || [[ "$path" == "/" ]]; then
    echo "Unsafe $label: $path" >&2
    exit 1
  fi
}
