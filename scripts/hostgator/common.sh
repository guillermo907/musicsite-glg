#!/usr/bin/env bash

set -euo pipefail

hostgator_repo_root() {
  git rev-parse --show-toplevel 2>/dev/null || {
    echo "Run this command from inside the Guillermo Lopez Guitar repository." >&2
    exit 1
  }
}

hostgator_require_command() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing required command: $1" >&2
    exit 1
  }
}
