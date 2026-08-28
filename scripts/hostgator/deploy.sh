#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"
hostgator_load_env

mode="${1:-}"
if [[ "$mode" != "--dry-run" && "$mode" != "--confirm-publish" ]]; then
  echo "Usage: $0 --dry-run|--confirm-publish" >&2
  echo "A real deployment always requires --confirm-publish." >&2
  exit 2
fi

node scripts/hostgator/check-route-parity.mjs
bash scripts/hostgator/test.sh
bash scripts/hostgator/package.sh
archive="$(cat dist/hostgator/latest.txt)"

if [[ "$mode" == "--dry-run" ]]; then
  echo "Dry run passed. No network connection or remote mutation was attempted."
  echo "Validated release: $archive"
  exit 0
fi

hostgator_require_clean_tree
if [[ "$(git branch --show-current)" != "codex/deploy-hostgator" ]]; then
  echo "Deployment stopped: switch to codex/deploy-hostgator first." >&2
  exit 1
fi
if [[ "${DEPLOY_CONFIRM:-}" != "hostgator" ]]; then
  echo "Deployment stopped: set DEPLOY_CONFIRM=hostgator for this publication." >&2
  exit 1
fi

required_vars=(
  HOSTGATOR_SSH_HOST HOSTGATOR_SSH_USER HOSTGATOR_REMOTE_PUBLIC_ROOT
  HOSTGATOR_REMOTE_PRIVATE_ROOT HOSTGATOR_REMOTE_RELEASES_ROOT HOSTGATOR_HEALTH_URL
)
for variable in "${required_vars[@]}"; do
  if [[ -z "${!variable:-}" ]]; then
    echo "Deployment stopped: $variable is not configured." >&2
    exit 1
  fi
done

hostgator_validate_remote_path HOSTGATOR_REMOTE_PUBLIC_ROOT "$HOSTGATOR_REMOTE_PUBLIC_ROOT"
hostgator_validate_remote_path HOSTGATOR_REMOTE_PRIVATE_ROOT "$HOSTGATOR_REMOTE_PRIVATE_ROOT"
hostgator_validate_remote_path HOSTGATOR_REMOTE_RELEASES_ROOT "$HOSTGATOR_REMOTE_RELEASES_ROOT"

first_marker="$repo_root/.local/hostgator-first-deploy-complete"
if [[ ! -f "$first_marker" && "${HOSTGATOR_FIRST_DEPLOY_APPROVED:-}" != "I_UNDERSTAND_THIS_PUBLISHES" ]]; then
  echo "First publication stopped. Set HOSTGATOR_FIRST_DEPLOY_APPROVED=I_UNDERSTAND_THIS_PUBLISHES." >&2
  exit 1
fi

hostgator_require_command ssh
hostgator_require_command sftp
hostgator_require_command curl

port="${HOSTGATOR_SSH_PORT:-22}"
if [[ ! "$HOSTGATOR_SSH_USER" =~ ^[A-Za-z0-9._-]+$ ]] ||
   [[ ! "$HOSTGATOR_SSH_HOST" =~ ^[A-Za-z0-9.-]+$ ]] ||
   [[ ! "$port" =~ ^[0-9]+$ ]] ||
   [[ ! "$HOSTGATOR_HEALTH_URL" =~ ^https:// ]]; then
  echo "Deployment stopped: invalid SSH identity, port, or non-HTTPS health URL." >&2
  exit 1
fi
if [[ -n "${HOSTGATOR_SSH_KEY_FILE:-}" && ! -f "$HOSTGATOR_SSH_KEY_FILE" ]]; then
  echo "Deployment stopped: HOSTGATOR_SSH_KEY_FILE does not exist." >&2
  exit 1
fi
ssh_args=(-p "$port" -o BatchMode=yes)
sftp_args=(-P "$port" -o BatchMode=yes)
if [[ -n "${HOSTGATOR_SSH_KEY_FILE:-}" ]]; then
  ssh_args+=(-i "$HOSTGATOR_SSH_KEY_FILE")
  sftp_args+=(-i "$HOSTGATOR_SSH_KEY_FILE")
fi
remote="$HOSTGATOR_SSH_USER@$HOSTGATOR_SSH_HOST"
release_id="$(basename "$archive" .zip)"
remote_archive="$HOSTGATOR_REMOTE_RELEASES_ROOT/incoming/$release_id.zip"
remote_release="$HOSTGATOR_REMOTE_RELEASES_ROOT/releases/$release_id"
remote_backup="$HOSTGATOR_REMOTE_RELEASES_ROOT/backups/$release_id-public-html.tar.gz"
remote_db_backup="$HOSTGATOR_REMOTE_RELEASES_ROOT/backups/$release_id-database.sql"

echo "Refreshing remote branch information before publication..."
git fetch origin --prune
if [[ "$(git rev-parse main)" != "$(git rev-parse origin/main)" ]]; then
  echo "Deployment stopped: update local main from origin/main first." >&2
  exit 1
fi
if ! git merge-base --is-ancestor main HEAD; then
  echo "Deployment stopped: codex/deploy-hostgator does not contain current main." >&2
  exit 1
fi
if [[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/codex/deploy-hostgator)" ]]; then
  echo "Deployment stopped: push the current deployment branch first." >&2
  exit 1
fi

ssh "${ssh_args[@]}" "$remote" mkdir -p \
  "$HOSTGATOR_REMOTE_RELEASES_ROOT/incoming" \
  "$HOSTGATOR_REMOTE_RELEASES_ROOT/releases" \
  "$HOSTGATOR_REMOTE_RELEASES_ROOT/backups"

sftp_batch="$(mktemp "${TMPDIR:-/tmp}/hostgator-sftp.XXXXXX")"
cleanup() { rm -f "$sftp_batch"; }
trap cleanup EXIT
printf 'put "%s" "%s"\n' "$archive" "$remote_archive" >"$sftp_batch"
sftp "${sftp_args[@]}" -b "$sftp_batch" "$remote"

ssh "${ssh_args[@]}" "$remote" bash -s -- \
  "$remote_archive" "$remote_release" "$remote_backup" "$remote_db_backup" \
  "$HOSTGATOR_REMOTE_PUBLIC_ROOT" "$HOSTGATOR_REMOTE_PRIVATE_ROOT" <<'REMOTE_DEPLOY'
set -euo pipefail
archive="$1"
release="$2"
backup="$3"
db_backup="$4"
public_root="$5"
private_root="$6"

mkdir -p "$release" "$public_root" "$private_root"
unzip -q "$archive" -d "$release"
test -f "$release/public_html/index.html"
test -f "$public_root/api/config.local.php" || {
  echo "Missing persistent production config: $public_root/api/config.local.php" >&2
  exit 1
}
test -f "$release/private/bin/backup-database.php"
test -f "$release/private/bin/install.php"
test -f "$release/private/bin/migrate.php"
test -f "$release/private/bin/restore-database.php"
tar --exclude='./uploads' --exclude='./api/config.local.php' -czf "$backup" -C "$public_root" .

rsync -a --exclude 'config/local.php' "$release/private/" "$private_root/"
ln -sfn "$public_root/api/config.local.php" "$private_root/api/config.local.php"
php "$private_root/bin/backup-database.php" --output "$db_backup"
php "$private_root/bin/migrate.php"
php "$private_root/bin/install.php" --content "$private_root/data/site-content.json"

rsync -a --delete \
  --exclude 'uploads/' \
  --exclude 'api/config.local.php' \
  "$release/public_html/" "$public_root/"
mkdir -p "$public_root/uploads"
cp "$release/public_html/uploads/.htaccess" "$public_root/uploads/.htaccess"
REMOTE_DEPLOY

if ! curl --fail --silent --show-error --retry 5 --retry-delay 2 "$HOSTGATOR_HEALTH_URL" >/dev/null; then
  echo "Health check failed; restoring the previous public release." >&2
  ssh "${ssh_args[@]}" "$remote" bash -s -- \
    "$remote_backup" "$remote_db_backup" "$HOSTGATOR_REMOTE_PUBLIC_ROOT" "$HOSTGATOR_REMOTE_PRIVATE_ROOT" <<'REMOTE_ROLLBACK'
set -euo pipefail
backup="$1"
db_backup="$2"
public_root="$3"
private_root="$4"
temp_empty="$(mktemp -d)"
rsync -a --delete \
  --exclude 'uploads/' \
  --exclude 'api/config.local.php' \
  "$temp_empty/" "$public_root/"
tar -xzf "$backup" -C "$public_root"
rmdir "$temp_empty"
php "$private_root/bin/restore-database.php" --input "$db_backup"
REMOTE_ROLLBACK
  exit 1
fi

mkdir -p "$(dirname "$first_marker")"
touch "$first_marker"
echo "HostGator deployment passed health checks: $HOSTGATOR_HEALTH_URL"
