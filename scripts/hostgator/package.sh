#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"
hostgator_require_command node
hostgator_require_command zip

if [[ "${1:-}" != "--skip-build" ]]; then
  bash scripts/hostgator/build.sh
elif [[ ! -f dist/hostgator/stage/public_html/index.html ]]; then
  echo "Cannot skip build: dist/hostgator/stage/public_html/index.html is missing." >&2
  exit 1
fi

node scripts/hostgator/validate-artifact.mjs dist/hostgator/stage

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
short_sha="$(git rev-parse --short=12 HEAD)"
release_name="guillermo-guitar-hostgator-${timestamp}-${short_sha}"
release_root="$repo_root/dist/hostgator/releases"
release="$release_root/$release_name"
mkdir -p "$release_root"
if [[ -e "$release" ]]; then
  echo "Release directory already exists: $release" >&2
  exit 1
fi
mkdir -p "$release"

rsync -a dist/hostgator/stage/public_html/ "$release/public_html/"
if [[ -d dist/hostgator/stage/private ]]; then
  rsync -a --exclude 'backups/' dist/hostgator/stage/private/ "$release/private/"
fi
node scripts/hostgator/create-manual-sql.mjs "$release"
cp hostgator/api/config.local.php.example "$release/config.local.php.example"
cp scripts/hostgator/UPLOAD-INSTRUCTIONS.md "$release/UPLOAD-INSTRUCTIONS.md"

printf '%s\n' \
  '{' \
  "  \"name\": \"$release_name\"," \
  "  \"commit\": \"$(git rev-parse HEAD)\"," \
  "  \"builtAt\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"," \
  '  "productionRuntime": "apache-php-mysql",' \
  '  "requiresNode": false' \
  '}' >"$release/release.json"

node scripts/hostgator/validate-artifact.mjs "$release"

(
  cd "$release"
  zip -qr hostgator-site.zip public_html private release.json
)

(
  cd "$release"
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 hostgator-site.zip hostgator-install.sql hostgator-update.sql config.local.php.example release.json >SHA256SUMS
  else
    sha256sum hostgator-site.zip hostgator-install.sql hostgator-update.sql config.local.php.example release.json >SHA256SUMS
  fi
)

printf '%s\n' "$release" >dist/hostgator/latest.txt
echo "Manual HostGator release ready: $release"
