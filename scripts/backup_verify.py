#!/usr/bin/env python3
"""Create and verify a checksummed backup manifest before trusting a recovery copy.

Usage:
    python3 scripts/backup_verify.py create /backups/tenor.dump --manifest /backups/tenor.sha256
    python3 scripts/backup_verify.py verify /backups/tenor.dump --manifest /backups/tenor.sha256

Checks that the backup exists, is non-empty, has a recorded SHA-256 digest and
matches it on verification, and records file size and timestamp in the manifest.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from datetime import UTC, datetime
from pathlib import Path


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def manifest_path(args: argparse.Namespace, backup: Path) -> Path:
    return (
        Path(args.manifest) if args.manifest else backup.with_suffix(backup.suffix + ".sha256.json")
    )


def create(backup: Path, manifest: Path) -> int:
    if not backup.is_file() or backup.stat().st_size == 0:
        print(f"FAIL: backup {backup} is missing or empty", file=sys.stderr)
        return 1
    if manifest.exists() and manifest.samefile(backup):
        print("FAIL: manifest must be separate from the backup", file=sys.stderr)
        return 1
    payload = {
        "file": backup.name,
        "size_bytes": backup.stat().st_size,
        "sha256": sha256_file(backup),
        "created_at": datetime.now(UTC).isoformat(),
        "restore_check": "pending",
    }
    manifest.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"created {manifest} sha256={payload['sha256']} size={payload['size_bytes']}")
    return 0


def verify(backup: Path, manifest: Path) -> int:
    if not backup.is_file() or backup.stat().st_size == 0:
        print(f"FAIL: backup {backup} is missing or empty", file=sys.stderr)
        return 1
    if not manifest.is_file():
        print(f"FAIL: manifest {manifest} not found; run create first", file=sys.stderr)
        return 1
    try:
        expected = json.loads(manifest.read_text(encoding="utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        print(f"FAIL: manifest is not valid JSON: {error}", file=sys.stderr)
        return 1
    if not isinstance(expected, dict):
        print("FAIL: manifest must be a JSON object", file=sys.stderr)
        return 1
    actual_hash = sha256_file(backup)
    actual_size = backup.stat().st_size
    problems = []
    if expected.get("sha256") != actual_hash:
        problems.append(f"digest {actual_hash} != recorded {expected.get('sha256')}")
    if expected.get("size_bytes") != actual_size:
        problems.append(f"size {actual_size} != recorded {expected.get('size_bytes')}")
    if problems:
        print("FAIL: " + "; ".join(problems), file=sys.stderr)
        return 1
    print(f"PASS: {backup} matches manifest ({actual_size} bytes, sha256 {actual_hash[:16]}…)")
    return 0


def mark_restored(backup: Path, manifest: Path) -> int:
    if verify(backup, manifest) != 0:
        return 1
    payload = json.loads(manifest.read_text(encoding="utf-8"))
    payload["restore_check"] = {
        "verified_at": datetime.now(UTC).isoformat(),
        "result": "restored-and-queried",
    }
    manifest.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"recorded restore check in {manifest}")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    for name in ("create", "verify", "mark-restored"):
        command = subparsers.add_parser(name)
        command.add_argument("backup", type=Path)
        command.add_argument("--manifest", default="", help="manifest path (default beside backup)")
    args = parser.parse_args(argv)
    manifest = manifest_path(args, args.backup)
    if args.command == "create":
        return create(args.backup, manifest)
    if args.command == "mark-restored":
        return mark_restored(args.backup, manifest)
    return verify(args.backup, manifest)


if __name__ == "__main__":
    raise SystemExit(main())
