#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"
hostgator_require_command php

port="${HOSTGATOR_LOCAL_PORT:-8088}"
export APP_URL="${APP_URL:-http://127.0.0.1:$port}"
export DB_DSN="${DB_DSN:-mysql:host=127.0.0.1;port=3306;dbname=glg_hostgator_local;charset=utf8mb4}"
export DB_USER="${DB_USER:-root}"
export DB_PASSWORD="${DB_PASSWORD:-}"
export SESSION_SECRET="${SESSION_SECRET:-local-development-session-secret-32-chars}"
export ADMIN_EMAILS="${ADMIN_EMAILS:-admin@example.test}"
export LOCAL_TEST_LOGIN="${LOCAL_TEST_LOGIN:-true}"
export UPLOAD_DIRECTORY="${UPLOAD_DIRECTORY:-$repo_root/dist/hostgator/local-uploads}"
export UPLOAD_PUBLIC_BASE_URL="${UPLOAD_PUBLIC_BASE_URL:-/uploads}"

bash scripts/hostgator/build.sh
mkdir -p "$UPLOAD_DIRECTORY"

if [[ "${HOSTGATOR_SKIP_LOCAL_INSTALL:-false}" != "true" ]]; then
  if ! php hostgator/bin/install.php --content="$repo_root/data/site-content.json"; then
    echo "Local MySQL setup failed. Create glg_hostgator_local or set DB_DSN, DB_USER, and DB_PASSWORD." >&2
    exit 1
  fi
fi

echo "Serving the canonical PHP/MySQL application at $APP_URL"
echo "Local test login is enabled only for this development server."
exec php -S "127.0.0.1:$port" \
  -t dist/hostgator/stage/public_html hostgator/api/tests/dev-router.php
