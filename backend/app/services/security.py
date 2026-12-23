"""Password hashing and JWT creation/verification."""

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import jwt
from pwdlib import PasswordHash

from app.config import get_settings

_password_hasher = PasswordHash.recommended()
_dummy_hash = _password_hasher.hash("dummy password for missing accounts")
SESSION_COOKIE = "tenor_session"
SESSION_AUDIENCE = "tenor-browser"


def hash_password(plain: str) -> str:
    """Hash a password with Argon2."""
    return _password_hasher.hash(plain)


def verify_password(plain: str, hashed: str | None) -> bool:
    """Check a plaintext password against a stored Argon2 hash."""
    matches = _password_hasher.verify(plain, hashed if hashed is not None else _dummy_hash)
    return hashed is not None and matches


def create_access_token(subject: str, session_id: UUID, *, audience: str | None = None) -> str:
    """Mint a signed access token for a user id, expiring per config."""
    settings = get_settings()
    now = datetime.now(UTC)
    expires = now + timedelta(minutes=settings.access_token_minutes)
    payload: dict[str, Any] = {
        "sub": subject,
        "sid": str(session_id),
        "iat": int(now.timestamp()),
        "exp": int(expires.timestamp()),
    }
    if audience is not None:
        payload["aud"] = audience
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str, *, audience: str | None = None) -> tuple[UUID, UUID]:
    """Return the user and session IDs, raising ``jwt.InvalidTokenError`` if bad."""
    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.jwt_secret,
        algorithms=[settings.jwt_algorithm],
        audience=audience,
        options={"require": ["sub", "sid", "iat", "exp"]},
    )
    subject = payload.get("sub")
    if not subject:
        raise jwt.InvalidTokenError("token has no subject")
    return UUID(str(subject)), UUID(str(payload["sid"]))
