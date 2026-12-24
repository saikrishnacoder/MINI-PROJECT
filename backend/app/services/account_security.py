"""Single-use email and recovery codes, authenticator enrollment and session issuance."""

import base64
import hashlib
import hmac
import json
import logging
import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

import pyotp
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models.users import AuthCode, AuthSession, User
from app.services.mail import send_email
from app.services.security import (
    SESSION_AUDIENCE,
    create_access_token,
    hash_password,
    verify_password,
)

logger = logging.getLogger(__name__)
EXPIRED_CODE = "This code is invalid or expired. Request a new code and try again."


def locked_user(session: Session, email: str) -> User | None:
    # Serialize issuance, password changes and the use of single-use credentials.
    return session.scalar(
        select(User)
        .where(User.email == email.lower(), User.hashed_password != User.DISABLED_PASSWORD)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def digest(value: str) -> str:
    # Only high-entropy random codes use this digest. Passwords use Argon2.
    return hashlib.sha256(value.strip().lower().encode()).hexdigest()


def _code_digest(value: str, purpose: str) -> str:
    if purpose == "verify":
        return hmac.digest(
            get_settings().jwt_secret.encode(), value.strip().encode(), "sha256"
        ).hex()
    return digest(value)


def deliver_code(email: str, purpose: str, code: str) -> None:
    verifying = purpose == "verify"
    subject = "Verify your Tenor email" if verifying else "Reset your Tenor password"
    action = "verify your email address" if verifying else "reset your password"
    try:
        send_email(
            get_settings(),
            email,
            subject,
            f"Enter this code in Tenor to {action}:\n\n{code}\n\n"
            "It expires in 15 minutes. Never share this code. "
            "If you did not request it, ignore this message.",
        )
    except OSError:
        logger.warning("Could not deliver Tenor account email. Purpose=%s", purpose)


def require_mail() -> None:
    if not get_settings().invitation_smtp_host.strip():
        raise HTTPException(503, "Account email is unavailable. Please contact support.")


def request_code(session: Session, tasks: BackgroundTasks, email: str, purpose: str) -> None:
    require_mail()
    user = locked_user(session, email)
    if not user or (purpose == "verify" and user.email_verified):
        return
    now = datetime.now(UTC)
    record = session.get(AuthCode, (user.id, purpose))
    if record and record.issued_at > now - timedelta(minutes=1):
        return
    if not record:
        record = AuthCode(user_id=user.id, purpose=purpose)
        session.add(record)
    code = f"{secrets.randbelow(1_000_000):06d}" if purpose == "verify" else secrets.token_hex(10)
    record.digest = _code_digest(code, purpose)
    record.issued_at = now
    record.expires_at = now + timedelta(minutes=15)
    # FastAPI closes the function-scoped transaction before running background tasks.
    tasks.add_task(deliver_code, user.email, purpose, code)


def consume_code(session: Session, user: User | None, purpose: str, code: str) -> None:
    if (
        user is None
        or session.scalar(
            delete(AuthCode)
            .where(
                AuthCode.user_id == user.id,
                AuthCode.purpose == purpose,
                AuthCode.digest == _code_digest(code, purpose),
                AuthCode.expires_at > func.now(),
            )
            .returning(AuthCode.user_id)
        )
        is None
    ):
        raise HTTPException(400, EXPIRED_CODE)


def _vault(purpose: bytes) -> Fernet:
    # Separate short-lived enrollment tickets from persistent authenticator secrets.
    key = HKDF(
        algorithm=hashes.SHA256(), length=32, salt=None, info=b"tenor/mfa/v1/" + purpose
    ).derive(get_settings().jwt_secret.encode())
    return Fernet(base64.urlsafe_b64encode(key))


def begin_mfa(user: User, sid: UUID) -> dict[str, str]:
    if user.mfa_secret:
        raise HTTPException(409, "An authenticator is already enabled.")
    secret = pyotp.random_base32()
    ticket = json.dumps([str(user.id), str(sid), secret]).encode()
    return {
        "setup": _vault(b"setup").encrypt(ticket).decode(),
        "secret": secret,
        "uri": pyotp.TOTP(secret).provisioning_uri(name=user.email, issuer_name="Tenor"),
    }


def _verify_totp(user: User, secret: str, code: str) -> bool:
    if not code.isascii() or not code.isdigit() or len(code) != 6:
        return False
    totp = pyotp.TOTP(secret)
    now = datetime.now(UTC)
    for offset in (0, -1, 1):
        step = totp.timecode(now) + offset
        if step > (user.mfa_last_step or 0) and totp.verify(
            code, for_time=now + timedelta(seconds=offset * totp.interval)
        ):
            user.mfa_last_step = step
            return True
    return False


def enable_mfa(user: User, sid: UUID, ticket: str, code: str) -> list[str]:
    if user.mfa_secret:
        raise HTTPException(409, "An authenticator is already enabled.")
    expired = HTTPException(400, "Setup expired. Start again on this device.")
    try:
        account, device, secret = json.loads(_vault(b"setup").decrypt(ticket, ttl=600))
    except InvalidToken as exc:
        raise expired from exc
    if account != str(user.id) or str(sid) != device:
        raise expired
    if not _verify_totp(user, secret, code):
        raise HTTPException(400, "Enter the current six-digit code from your authenticator.")
    user.mfa_secret = _vault(b"secret").encrypt(secret.encode()).decode()
    return replace_recovery_codes(user)


def replace_recovery_codes(user: User) -> list[str]:
    codes = [secrets.token_hex(10) for _ in range(8)]
    user.recovery_hashes = [digest(value) for value in codes]
    return codes


def require_factor(user: User, code: str | None, *, allow_recovery: bool = True) -> bool:
    """Validate the factor and report whether a recovery code was consumed."""
    if not user.mfa_secret:
        return False
    if code:
        stored = user.recovery_hashes or []
        candidate = digest(code)
        if allow_recovery and candidate in stored:
            user.recovery_hashes = [item for item in stored if item != candidate]
            return True
        try:
            secret = _vault(b"secret").decrypt(user.mfa_secret).decode()
        except InvalidToken as exc:
            if not allow_recovery:
                raise HTTPException(
                    403, "Re-enroll your authenticator using a recovery code."
                ) from exc
            raise HTTPException(
                403, {"code": "mfa_required", "message": "Use a recovery code to continue."}
            ) from exc
        if _verify_totp(user, secret, code.strip()):
            return False
    if not allow_recovery:
        raise HTTPException(403, "Enter a fresh six-digit code from your authenticator.")
    raise HTTPException(
        403,
        {
            "code": "mfa_required",
            "message": "Enter a fresh authenticator code or an unused recovery code.",
        },
    )


def confirm_password(user: User, password: str) -> None:
    if not verify_password(password, user.hashed_password):
        raise HTTPException(400, "The current password is incorrect.")


def invalidate(session: Session, user: User, *, keep: UUID | None = None) -> None:
    statement = delete(AuthSession).where(AuthSession.user_id == user.id)
    if keep:
        statement = statement.where(AuthSession.id != keep)
    session.execute(statement)
    session.execute(delete(AuthCode).where(AuthCode.user_id == user.id))


def replace_password(session: Session, user: User, new_password: str) -> None:
    if verify_password(new_password, user.hashed_password):
        raise HTTPException(400, "Choose a password different from the current one.")
    user.hashed_password = hash_password(new_password)
    invalidate(session, user)


def issue_session(session: Session, user: User, device: str, *, browser: bool) -> str:
    now = datetime.now(UTC)
    session.execute(delete(AuthSession).where(AuthSession.expires_at <= now))
    session.execute(delete(AuthCode).where(AuthCode.expires_at <= now))
    record = AuthSession(
        user_id=user.id,
        device=device,
        expires_at=now + timedelta(minutes=get_settings().access_token_minutes),
    )
    session.add(record)
    session.flush()
    return create_access_token(
        str(user.id), record.id, audience=SESSION_AUDIENCE if browser else None
    )
