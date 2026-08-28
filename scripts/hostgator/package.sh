#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"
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
release_dir="$repo_root/dist/hostgator/releases"
archive="$release_dir/$release_name.zip"
mkdir -p "$release_dir"

cat >dist/hostgator/stage/release.json <<JSON
{
  "name": "$release_name",
  "commit": "$(git rev-parse HEAD)",
  "builtAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "productionRuntime": "apache-php-mysql",
  "requiresNode": false
}
JSON

(
  cd dist/hostgator/stage
  zip -qr "$archive" public_html private release.json
)

if command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "$archive" >"$archive.sha256"
else
  sha256sum "$archive" >"$archive.sha256"
fi
printf '%s\n' "$archive" >dist/hostgator/latest.txt

echo "HostGator release package: $archive"
echo "Checksum: $archive.sha256"
