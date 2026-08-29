#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"

integration_mode="${1:-auto}"
if [[ "$integration_mode" != "auto" && "$integration_mode" != "--integration" && "$integration_mode" != "--no-integration" ]]; then
  echo "Usage: $0 [--integration|--no-integration]" >&2
  exit 2
fi

echo "Running shared frontend tests..."
npm test
echo "Running TypeScript checks..."
npm run lint
node scripts/hostgator/check-route-parity.mjs

mapfile_safe=()
while IFS= read -r -d '' file; do mapfile_safe+=("$file"); done < <(find hostgator deploy/hostgator -type f -name '*.php' -print0 2>/dev/null || true)

lint_php() {
  if command -v php >/dev/null 2>&1; then
    for file in "${mapfile_safe[@]}"; do php -l "$file" >/dev/null; done
    return
  fi
  if command -v docker >/dev/null 2>&1; then
    docker run --rm -v "$repo_root:/workspace:ro" -w /workspace php:8.3-cli \
      sh -c 'find hostgator deploy/hostgator -type f -name "*.php" -exec php -l {} \;' >/dev/null
    return
  fi
  echo "PHP lint unavailable: install PHP 8.x or Docker." >&2
  return 1
}

echo "Linting PHP..."
lint_php

if [[ "$integration_mode" == "--no-integration" ]]; then
  echo "HostGator integration simulation explicitly skipped."
  exit 0
fi

native_integration_ran=false
if command -v php >/dev/null 2>&1 && [[ -n "${HOSTGATOR_TEST_DSN:-}" ]]; then
  echo "Running isolated native PHP/MySQL integration suite..."
  php hostgator/api/tests/run.php
  native_integration_ran=true
fi

if ! command -v docker >/dev/null 2>&1; then
  if [[ "$native_integration_ran" != "true" ]]; then
    if [[ "$integration_mode" == "--integration" ]]; then
      echo "HostGator integration requires Docker or HOSTGATOR_TEST_DSN for the isolated native PHP/MySQL suite." >&2
      exit 1
    fi
    echo "HostGator integration skipped: no Docker or HOSTGATOR_TEST_DSN is available."
    exit 0
  fi
  bash scripts/hostgator/build.sh
  node scripts/hostgator/validate-artifact.mjs dist/hostgator/stage
  native_port="${HOSTGATOR_NATIVE_TEST_PORT:-8098}"
  native_log="$(mktemp "${TMPDIR:-/tmp}/glg-hostgator-http.XXXXXX")"
  mkdir -p "$repo_root/dist/hostgator/local-uploads"
  DB_DSN="$HOSTGATOR_TEST_DSN" \
  DB_USER="${HOSTGATOR_TEST_DB_USER:-root}" \
  DB_PASSWORD="${HOSTGATOR_TEST_DB_PASSWORD:-}" \
  SESSION_SECRET="hostgator-native-http-secret-at-least-32-characters" \
  ADMIN_EMAILS="integration@example.com" \
  LOCAL_TEST_LOGIN="true" \
  UPLOAD_DIRECTORY="$repo_root/dist/hostgator/local-uploads" \
  UPLOAD_PUBLIC_BASE_URL="/uploads" \
  APP_URL="http://127.0.0.1:$native_port" \
    php -S "127.0.0.1:$native_port" \
      -t dist/hostgator/stage/public_html hostgator/api/tests/dev-router.php \
      >"$native_log" 2>&1 &
  native_pid=$!
  cleanup_native() {
    status=$?
    kill "$native_pid" >/dev/null 2>&1 || true
    wait "$native_pid" >/dev/null 2>&1 || true
    if [[ "$status" -ne 0 ]]; then cat "$native_log" >&2; fi
    rm -f "$native_log"
    return "$status"
  }
  trap cleanup_native EXIT
  for attempt in {1..30}; do
    if curl --fail --silent --show-error "http://127.0.0.1:$native_port/api/health" >/dev/null 2>&1; then
      break
    fi
    if [[ "$attempt" == "30" ]]; then
      cat "$native_log" >&2
      echo "Native HostGator HTTP simulation did not become ready." >&2
      exit 1
    fi
    sleep 0.25
  done
  HOSTGATOR_BASE_URL="http://127.0.0.1:$native_port" hostgator/tests/run.sh
  echo "HostGator tests passed with native PHP/MySQL HTTP integration; Docker Apache simulation was unavailable."
  exit 0
fi

if [[ ! -f dist/hostgator/stage/public_html/index.html ]]; then
  bash scripts/hostgator/build.sh
fi

compose=(docker compose -f compose.hostgator.yml)
cleanup() {
  "${compose[@]}" down --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT

"${compose[@]}" up -d --build
"${compose[@]}" exec -T web php /var/www/private/bin/install.php \
  --content=/var/www/private/data/site-content.json
health_url="http://127.0.0.1:${HOSTGATOR_LOCAL_PORT:-8088}/api/health"
for attempt in {1..45}; do
  if curl --fail --silent --show-error "$health_url" >/dev/null 2>&1; then
    break
  fi
  if [[ "$attempt" == "45" ]]; then
    "${compose[@]}" logs web db >&2
    echo "HostGator integration health check failed: $health_url" >&2
    exit 1
  fi
  sleep 1
done

if [[ -x hostgator/tests/run.sh ]]; then
  HOSTGATOR_BASE_URL="http://127.0.0.1:${HOSTGATOR_LOCAL_PORT:-8088}" hostgator/tests/run.sh
fi

curl --fail --silent --show-error "http://127.0.0.1:${HOSTGATOR_LOCAL_PORT:-8088}/" >/dev/null
node scripts/hostgator/validate-artifact.mjs dist/hostgator/stage
echo "HostGator tests and local Apache/PHP/MySQL simulation passed."
