#!/usr/bin/env python3
"""Create and verify a SHA-256 manifest. Use recovery.py to test a real restore."""

import argparse
import hashlib
import json
import math
import os
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import NamedTemporaryFile


def sha256_file(path: Path) -> str:
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def write_manifest(path: Path, payload: dict) -> None:
    # A reader sees either the old manifest or a complete new one.
    temporary_path = None
    try:
        with NamedTemporaryFile(dir=path.parent, delete=False, mode="w", encoding="utf-8") as tmp:
            temporary_path = Path(tmp.name)
            json.dump(payload, tmp, indent=2, allow_nan=False)
            tmp.write("\n")
            tmp.flush()
            os.fsync(tmp.fileno())
        os.replace(temporary_path, path)
        temporary_path = None
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


def make_manifest(backup: Path, manifest: Path) -> dict:
    if not backup.is_file() or backup.stat().st_size == 0:
        raise ValueError("Backup missing or empty")
    if manifest.is_symlink() or (manifest.exists() and manifest.samefile(backup)):
        raise ValueError("Unsafe manifest location")
    return {
        "file": backup.name,
        "size_bytes": backup.stat().st_size,
        "sha256": sha256_file(backup),
        "created_at": datetime.fromtimestamp(backup.stat().st_mtime, UTC).isoformat(),
    }


def check(backup: Path, manifest: Path, max_age_hours: float | None = None) -> dict:
    expected = json.loads(manifest.read_text(encoding="utf-8"))
    if not isinstance(expected, dict) or not isinstance(expected.get("created_at"), str):
        raise ValueError("Invalid manifest")
    actual = make_manifest(backup, manifest)
    if any(expected.get(key) != actual[key] for key in ("file", "size_bytes", "sha256")):
        raise ValueError("File name, size or checksum mismatch")
    age = datetime.now(UTC) - datetime.fromisoformat(expected["created_at"])
    if age < -timedelta(minutes=5):
        raise ValueError("Backup timestamp is in the future")
    if max_age_hours is not None and (
        not math.isfinite(max_age_hours)
        or max_age_hours <= 0
        or age.total_seconds() > max_age_hours * 3600
    ):
        raise ValueError("Backup is stale or maximum age is invalid")
    return expected


def create(backup: Path, manifest: Path) -> int:
    try:
        write_manifest(manifest, make_manifest(backup, manifest))
    except (OSError, ValueError, OverflowError):
        print("Cannot create backup manifest.", file=sys.stderr)
        return 1
    print("Created checksum manifest. Restore untested.")
    return 0


def verify(backup: Path, manifest: Path, max_age_hours: float | None = None) -> int:
    try:
        check(backup, manifest, max_age_hours)
    except (OSError, ValueError, TypeError, OverflowError):
        print("Backup integrity or freshness check failed.", file=sys.stderr)
        return 1
    print("Backup matches its checksum manifest. No restore performed.")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("create", "verify"))
    parser.add_argument("backup", type=Path)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument("--max-age-hours", type=float)
    args = parser.parse_args(argv)
    manifest = args.manifest or args.backup.with_suffix(args.backup.suffix + ".sha256.json")
    if args.command == "create":
        if args.max_age_hours is not None:
            parser.error("Maximum age applies to verify only")
        return create(args.backup, manifest)
    return verify(args.backup, manifest, args.max_age_hours)


if __name__ == "__main__":
    raise SystemExit(main())
