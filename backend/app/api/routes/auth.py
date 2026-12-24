"""Account identity, access recovery and revocable browser and API sessions."""

from datetime import UTC, datetime
from uuid import UUID

import jwt
from fastapi import APIRouter, BackgroundTasks, Depends, Form, HTTPException, Request, Response
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.api.deps import (
    CREDENTIALS_ERROR,
    REQUEST_TRANSACTION,
    get_current_user,
    require_browser_header,
)
from app.config import get_settings
from app.models.users import AuthActivity, AuthSession, User
from app.schemas.auth import (
    ChangePassword,
    ConfirmPassword,
    EmailRequest,
    EnableMFA,
    LoginRequest,
    RegisterRequest,
    ResetPassword,
    SecurityInfo,
    SessionInfo,
    TokenResponse,
    UserResponse,
    VerifyEmail,
)
from app.schemas.privacy import (
    AccountExport,
    DeleteAccount,
    DeletionReview,
    ExportCursor,
    ExportPage,
    PrivacyConfirmation,
)
from app.services import account_activity as activity
from app.services import account_export, account_privacy
from app.services import account_security as security
from app.services.account_activity import Action
from app.services.security import (
    SESSION_AUDIENCE,
    SESSION_COOKIE,
    decode_access_token,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

INVALID_CREDENTIALS = "Invalid email or password"


def _authenticate(
    session: Session,
    email: str,
    password: str,
    mfa_code: str | None,
    tasks: BackgroundTasks,
    *,
    device: str = "API token",
) -> User:
    if len(email) > 254 or not 1 <= len(password) <= 128:
        raise HTTPException(401, INVALID_CREDENTIALS)
    user = security.locked_user(session, email)
    if not verify_password(password, user.hashed_password if user else None) or user is None:
        raise HTTPException(401, INVALID_CREDENTIALS)
    if not user.email_verified:
        raise HTTPException(
            403,
            {
                "code": "verification_required",
                "message": "Verify your email before signing in. Request a code below.",
            },
        )
    recovery = security.require_factor(user, mfa_code)
    activity.record(session, user, Action.SIGN_IN, device, tasks=tasks, used_recovery=recovery)
    return user


def _locked_account(
    request: Request, user: User = Depends(get_current_user), session: Session = REQUEST_TRANSACTION
) -> User:
    # Recheck the session after acquiring the account lock so a concurrent reset wins.
    locked = security.locked_user(session, user.email)
    if not locked or locked.id != user.id or not session.get(AuthSession, request.state.session_id):
        raise CREDENTIALS_ERROR
    return locked


@router.post("/register", status_code=201)
def register(
    payload: RegisterRequest, tasks: BackgroundTasks, session: Session = REQUEST_TRANSACTION
) -> UserResponse:
    """Require proof of address before issuing deployed credentials."""
    settings = get_settings()
    verification = settings.deployed or bool(settings.invitation_smtp_host)
    if verification:
        security.require_mail()
    statement = (
        insert(User)
        .values(
            email=payload.email.lower(),
            hashed_password=hash_password(payload.password),
            full_name=payload.full_name,
            email_verified_at=None if verification else datetime.now(UTC),
        )
        .on_conflict_do_nothing(index_elements=[User.email])
        .returning(User)
    )
    user = session.scalar(statement)
    if user is None:
        raise HTTPException(409, "Email already registered")
    if verification:
        security.request_code(session, tasks, user.email, "verify")
    return UserResponse.model_validate(user)


@router.post("/verification/request", status_code=202)
def resend(
    payload: EmailRequest, tasks: BackgroundTasks, session: Session = REQUEST_TRANSACTION
) -> None:
    security.request_code(session, tasks, payload.email, "verify")


@router.post("/verify-email", status_code=204)
def verify_email(
    request: Request, payload: VerifyEmail, session: Session = REQUEST_TRANSACTION
) -> None:
    user = security.locked_user(session, payload.email)
    security.consume_code(session, user, "verify", payload.code)
    security.confirm_password(user, payload.password)
    user.email_verified_at = datetime.now(UTC)
    activity.record(session, user, Action.VERIFIED, activity.device_label(request))


@router.post("/password/request", status_code=202)
def forgot_password(
    payload: EmailRequest, tasks: BackgroundTasks, session: Session = REQUEST_TRANSACTION
) -> None:
    security.request_code(session, tasks, payload.email, "reset")


@router.post("/password/reset", status_code=204)
def reset_password(
    request: Request,
    tasks: BackgroundTasks,
    payload: ResetPassword,
    session: Session = REQUEST_TRANSACTION,
) -> None:
    user = security.locked_user(session, payload.email)
    security.consume_code(session, user, "reset", payload.code)
    recovery = security.require_factor(user, payload.mfa_code)
    user.email_verified_at = datetime.now(UTC)
    security.replace_password(session, user, payload.new_password)
    activity.record(
        session,
        user,
        Action.PASSWORD_RESET,
        activity.device_label(request),
        tasks=tasks,
        used_recovery=recovery,
    )


@router.post("/password/change", status_code=204)
def change_password(
    request: Request,
    tasks: BackgroundTasks,
    payload: ChangePassword,
    user: User = Depends(_locked_account),
    session: Session = REQUEST_TRANSACTION,
) -> Response:
    security.confirm_password(user, payload.password)
    recovery = security.require_factor(user, payload.mfa_code)
    security.replace_password(session, user, payload.new_password)
    activity.record(
        session,
        user,
        Action.PASSWORD_CHANGED,
        activity.device_label(request),
        tasks=tasks,
        used_recovery=recovery,
    )
    return _clear_cookie()


@router.post("/login")
def login(
    tasks: BackgroundTasks, payload: LoginRequest, session: Session = REQUEST_TRANSACTION
) -> TokenResponse:
    """Exchange credentials for a bearer token for API clients."""
    user = _authenticate(session, payload.email, payload.password, payload.mfa_code, tasks)
    return TokenResponse(
        access_token=security.issue_session(session, user, "API token", browser=False)
    )


@router.post("/token", include_in_schema=False)
def token_form(
    tasks: BackgroundTasks,
    form: OAuth2PasswordRequestForm = Depends(),
    mfa_code: str | None = Form(default=None, max_length=64),
    session: Session = REQUEST_TRANSACTION,
) -> TokenResponse:
    """OAuth2 password flow for the OpenAPI authorize button."""
    user = _authenticate(session, form.username, form.password, mfa_code, tasks)
    return TokenResponse(
        access_token=security.issue_session(session, user, "API token", browser=False)
    )


def _revoke_cookie(request: Request, session: Session, *, explicit: bool = False) -> None:
    cookie = request.cookies.get(SESSION_COOKIE)
    if not cookie:
        return
    try:
        uid, sid = decode_access_token(cookie, audience=SESSION_AUDIENCE)
    except (jwt.InvalidTokenError, ValueError):
        return
    user = session.get(User, uid, with_for_update=True) if explicit else None
    device = session.scalar(
        delete(AuthSession)
        .where(AuthSession.id == sid, AuthSession.user_id == uid)
        .returning(AuthSession.device)
    )
    if user and device:
        activity.record(session, user, Action.SIGN_OUT, device)


@router.post("/session", dependencies=[Depends(require_browser_header)])
def open_session(
    request: Request,
    tasks: BackgroundTasks,
    payload: LoginRequest,
    response: Response,
    session: Session = REQUEST_TRANSACTION,
) -> UserResponse:
    device = activity.device_label(request)
    user = _authenticate(
        session, payload.email, payload.password, payload.mfa_code, tasks, device=device
    )
    _revoke_cookie(request, session)
    settings = get_settings()
    response.set_cookie(
        SESSION_COOKIE,
        security.issue_session(session, user, device, browser=True),
        max_age=settings.access_token_minutes * 60,
        path="/api/v1",
        secure=settings.secure_session_cookie,
        httponly=True,
        samesite="strict",
    )
    return UserResponse.model_validate(user)


@router.get("/session")
def read_session(current_user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(current_user)


def _clear_cookie() -> Response:
    response = Response(status_code=204)
    response.delete_cookie(
        SESSION_COOKIE,
        path="/api/v1",
        secure=get_settings().secure_session_cookie,
        httponly=True,
        samesite="strict",
    )
    return response


@router.delete("/session", status_code=204, dependencies=[Depends(require_browser_header)])
def close_session(request: Request, session: Session = REQUEST_TRANSACTION) -> Response:
    _revoke_cookie(request, session, explicit=True)
    return _clear_cookie()


@router.get("/security")
def security_info(
    request: Request, user: User = Depends(get_current_user), session: Session = REQUEST_TRANSACTION
) -> SecurityInfo:
    rows = session.scalars(
        select(AuthSession)
        .where(AuthSession.user_id == user.id, AuthSession.expires_at > func.now())
        .order_by(AuthSession.created_at.desc())
    )
    return SecurityInfo(
        account_id=user.id,
        email_verified=user.email_verified,
        mfa_enabled=bool(user.mfa_secret),
        recovery_codes_left=len(user.recovery_hashes or []),
        activity=activity.recent(session, user),
        sessions=[
            SessionInfo(
                id=row.id,
                current=row.id == request.state.session_id,
                device=row.device,
                created_at=row.created_at,
                expires_at=row.expires_at,
            )
            for row in rows
        ],
    )


@router.delete("/sessions/{session_id}", status_code=204)
def revoke_session(
    session_id: UUID,
    request: Request,
    user: User = Depends(_locked_account),
    session: Session = REQUEST_TRANSACTION,
) -> Response:
    device = session.scalar(
        delete(AuthSession)
        .where(AuthSession.id == session_id, AuthSession.user_id == user.id)
        .returning(AuthSession.device)
    )
    if device:
        activity.record(session, user, Action.REVOKED, device)
    return _clear_cookie() if session_id == request.state.session_id else Response(status_code=204)


@router.delete("/sessions", status_code=204)
def sign_out_everywhere(
    request: Request, user: User = Depends(_locked_account), session: Session = REQUEST_TRANSACTION
) -> Response:
    security.invalidate(session, user)
    activity.record(session, user, Action.SIGN_OUT_ALL, activity.device_label(request))
    return _clear_cookie()


@router.post("/mfa/setup")
def setup_mfa(
    payload: ConfirmPassword, request: Request, user: User = Depends(_locked_account)
) -> dict[str, str]:
    security.confirm_password(user, payload.password)
    return security.begin_mfa(user, request.state.session_id)


@router.post("/mfa/enable")
def enable_mfa(
    tasks: BackgroundTasks,
    payload: EnableMFA,
    request: Request,
    user: User = Depends(_locked_account),
    session: Session = REQUEST_TRANSACTION,
) -> dict[str, list[str]]:
    codes = security.enable_mfa(user, request.state.session_id, payload.setup, payload.code)
    security.invalidate(session, user, keep=request.state.session_id)
    activity.record(session, user, Action.MFA_ENABLED, activity.device_label(request), tasks=tasks)
    return {"recovery_codes": codes}


@router.post("/mfa/recovery-codes")
def renew_recovery_codes(
    tasks: BackgroundTasks,
    payload: ConfirmPassword,
    request: Request,
    user: User = Depends(_locked_account),
    session: Session = REQUEST_TRANSACTION,
) -> dict[str, list[str]]:
    """Only a fresh authenticator code can authorize a replacement set."""
    security.confirm_password(user, payload.password)
    if not user.mfa_secret:
        raise HTTPException(409, "Enable two-step verification first.")
    security.require_factor(user, payload.mfa_code, allow_recovery=False)
    codes = security.replace_recovery_codes(user)
    security.invalidate(session, user, keep=request.state.session_id)
    activity.record(
        session, user, Action.CODES_REPLACED, activity.device_label(request), tasks=tasks
    )
    return {"recovery_codes": codes}


@router.post("/mfa/disable", status_code=204)
def disable_mfa(
    tasks: BackgroundTasks,
    payload: ConfirmPassword,
    request: Request,
    user: User = Depends(_locked_account),
    session: Session = REQUEST_TRANSACTION,
) -> None:
    security.confirm_password(user, payload.password)
    if not user.mfa_secret:
        raise HTTPException(409, "An authenticator is not enabled.")
    recovery = security.require_factor(user, payload.mfa_code)
    user.mfa_secret = None
    user.recovery_hashes = None
    user.mfa_last_step = None
    security.invalidate(session, user, keep=request.state.session_id)
    activity.record(
        session,
        user,
        Action.MFA_DISABLED,
        activity.device_label(request),
        tasks=tasks,
        used_recovery=recovery,
    )


@router.get("/account/export")
def export_account(
    user: User = Depends(get_current_user), session: Session = REQUEST_TRANSACTION
) -> AccountExport:
    return account_export.profile(session, user)


@router.post("/account/export/records")
def export_records(
    payload: ExportCursor,
    user: User = Depends(get_current_user),
    session: Session = REQUEST_TRANSACTION,
) -> ExportPage:
    if user.id != payload.account_id:
        raise HTTPException(403, "The signed-in account has changed.")
    return account_export.page(session, user, payload.after)


@router.get("/account/deletion-review")
def deletion_review(
    user: User = Depends(get_current_user), session: Session = REQUEST_TRANSACTION
) -> DeletionReview:
    return account_privacy.review(session, user)


def _confirm_privacy_change(user: User, payload: PrivacyConfirmation) -> bool:
    if user.id != payload.account_id:
        raise HTTPException(403, "The signed-in account has changed.")
    security.confirm_password(user, payload.password)
    return security.require_factor(user, payload.mfa_code)


@router.post("/activity/clear", status_code=204)
def clear_activity(
    payload: PrivacyConfirmation,
    request: Request,
    tasks: BackgroundTasks,
    user: User = Depends(_locked_account),
    session: Session = REQUEST_TRANSACTION,
) -> None:
    recovery = _confirm_privacy_change(user, payload)
    session.execute(delete(AuthActivity).where(AuthActivity.user_id == user.id))
    activity.record(
        session,
        user,
        Action.HISTORY_CLEARED,
        activity.device_label(request),
        tasks=tasks,
        used_recovery=recovery,
    )


@router.post("/account/delete", status_code=204)
def delete_account(
    payload: DeleteAccount,
    user: User = Depends(_locked_account),
    session: Session = REQUEST_TRANSACTION,
) -> Response:
    _confirm_privacy_change(user, payload)
    account_privacy.close_account(session, user, payload.successors)
    return _clear_cookie()
