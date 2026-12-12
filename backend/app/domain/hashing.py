"""Canonical JSON and SHA-256 for persisted snapshots."""

import hashlib
import json
from typing import Any


def canonical_json(payload: dict[str, Any]) -> str:
    return json.dumps(
        payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False
    )


def canonical_hash(payload: dict[str, Any]) -> str:
    return hashlib.sha256(canonical_json(payload).encode("utf-8")).hexdigest()


def canonical_manifest_json(payload: dict[str, Any]) -> str:
    """Serialize the explicit schema version and frozen scope in requirement-key order."""
    if type(payload.get("schema_version")) is not int:
        raise ValueError("A baseline manifest must declare its schema version.")
    return canonical_json(
        {**payload, "requirements": sorted(payload["requirements"], key=lambda item: item["key"])}
    )


def manifest_hash(payload: dict[str, Any]) -> str:
    return hashlib.sha256(canonical_manifest_json(payload).encode("utf-8")).hexdigest()
