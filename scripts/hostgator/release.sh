#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$script_dir/common.sh"

repo_root="$(hostgator_repo_root)"
cd "$repo_root"

echo "Running the HostGator release quality gate..."
bash scripts/hostgator/test.sh
echo "Building the static PHP/MySQL production artifact..."
bash scripts/hostgator/build.sh
echo "Creating the manual cPanel/phpMyAdmin release kit..."
bash scripts/hostgator/package.sh --skip-build

release="$(cat dist/hostgator/latest.txt)"
echo "Release complete. Nothing was uploaded or published."
echo "$release"
