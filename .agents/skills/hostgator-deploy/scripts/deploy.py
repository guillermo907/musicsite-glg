#!/usr/bin/env python3

import argparse
import subprocess
from pathlib import Path


def repository_root() -> Path:
    result = subprocess.run(
        ["git", "rev-parse", "--show-toplevel"],
        check=True,
        capture_output=True,
        text=True,
    )
    return Path(result.stdout.strip())


def run(command: list[str], root: Path) -> None:
    subprocess.run(command, cwd=root, check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Deterministic HostGator release workflow")
    parser.add_argument("action", choices=("build", "test", "package", "dry-run", "publish"))
    args = parser.parse_args()
    root = repository_root()

    commands = {
        "build": ["npm", "run", "build:hostgator"],
        "test": ["npm", "run", "test:hostgator"],
        "package": ["npm", "run", "package:hostgator"],
        "dry-run": ["npm", "run", "deploy-hostgator:dry-run"],
        "publish": ["npm", "run", "deploy-hostgator", "--", "--confirm-publish"],
    }
    run(commands[args.action], root)


if __name__ == "__main__":
    main()
