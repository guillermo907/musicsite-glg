#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"
hostgator_require_command node
hostgator_require_command rsync

required_sources=(
  package-lock.json next.config.mjs deploy/hostgator/tsconfig.static.json
  deploy/hostgator/public-html.htaccess deploy/hostgator/uploads.htaccess
  hostgator/api/index.php hostgator/api/config.local.php.example
  hostgator/api/migrations/001_initial_schema.sql data/site-content.json
)
for required_source in "${required_sources[@]}"; do
  if [[ ! -f "$required_source" ]]; then
    echo "HostGator build failed: required source is missing: $required_source" >&2
    exit 1
  fi
done
if [[ ! -x "$repo_root/node_modules/.bin/next" ]]; then
  echo "HostGator build failed: dependencies are missing. Run npm ci first." >&2
  exit 1
fi

echo "Generating the crawlable favicon fallback from the saved theme..."
"$repo_root/node_modules/.bin/tsx" scripts/generate-favicon-assets.ts

node scripts/hostgator/check-route-parity.mjs

temp_root="$(mktemp -d "${TMPDIR:-/tmp}/glg-hostgator-build.XXXXXX")"
cleanup() {
  rm -rf "$temp_root"
}
trap cleanup EXIT

echo "Creating isolated static-export workspace..."
rsync -a \
  --exclude '.git' \
  --exclude '.next' \
  --exclude 'dist' \
  --exclude 'node_modules' \
  --exclude '.env*' \
  --exclude 'src/app/api' \
  --exclude 'src/app/actions' \
  --exclude 'src/app/actions.ts' \
  --exclude 'src/auth.ts' \
  --exclude 'src/proxy.ts' \
  "$repo_root/" "$temp_root/"
ln -s "$repo_root/node_modules" "$temp_root/node_modules"

cp "$repo_root/next.config.mjs" "$temp_root/next.config.node.mjs"
cp "$repo_root/deploy/hostgator/tsconfig.static.json" "$temp_root/tsconfig.json"
cat >"$temp_root/next.config.mjs" <<'CONFIG'
/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
CONFIG

echo "Building HostGator static export..."
(
  cd "$temp_root"
  HOSTGATOR_STATIC_EXPORT=1 \
  NEXT_PUBLIC_HOSTGATOR_API_BASE="${NEXT_PUBLIC_HOSTGATOR_API_BASE:-/api}" \
  NEXT_PUBLIC_SITE_URL="${NEXT_PUBLIC_SITE_URL:-https://guillermolopez-music.com}" \
    "$repo_root/node_modules/.bin/next" build --webpack
)

if [[ ! -f "$temp_root/out/index.html" ]]; then
  echo "HostGator build failed: Next.js did not produce out/index.html." >&2
  exit 1
fi

stage="$repo_root/dist/hostgator/stage"
rm -rf "$stage"
mkdir -p "$stage/public_html" "$stage/private"
rsync -a "$temp_root/out/" "$stage/public_html/"

if [[ ! -d "$repo_root/hostgator/api" ]]; then
  echo "HostGator build failed: hostgator/api is missing." >&2
  exit 1
fi
rsync -a \
  --exclude '.env*' \
  --exclude '*.example' \
  --exclude 'bin/' \
  --exclude 'migrations/' \
  --exclude 'config.local.php' \
  "$repo_root/hostgator/api/" "$stage/public_html/api/"
cp "$repo_root/deploy/hostgator/public-html.htaccess" "$stage/public_html/.htaccess"
mkdir -p "$stage/public_html/uploads"
cp "$repo_root/deploy/hostgator/uploads.htaccess" "$stage/public_html/uploads/.htaccess"

mkdir -p "$stage/private/api"
rsync -a \
  --exclude '.env*' \
  --exclude '*.example' \
  --exclude 'config.local.php' \
  "$repo_root/hostgator/api/" "$stage/private/api/"

for private_path in migrations bin; do
  if [[ -d "$repo_root/hostgator/$private_path" ]]; then
    rsync -a --exclude '.env*' "$repo_root/hostgator/$private_path/" "$stage/private/$private_path/"
  fi
done
mkdir -p "$stage/private/data"
cp "$repo_root/data/site-content.json" "$stage/private/data/site-content.json"

node scripts/hostgator/validate-artifact.mjs "$stage"
echo "HostGator build ready: dist/hostgator/stage"
