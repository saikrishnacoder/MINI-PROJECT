"""Account registration, bearer credentials and browser sessions."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_browser_header
from app.config import get_settings
from app.db import get_session
from app.models.users import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserResponse
from app.services.security import (
    SESSION_AUDIENCE,
    SESSION_COOKIE,
    create_access_token,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

INVALID_CREDENTIALS = "Invalid email or password"


def _authenticate(session: Session, email: str, password: str) -> User:
    if len(email) > 254 or not 1 <= len(password) <= 128:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=INVALID_CREDENTIALS)
    user = session.scalar(select(User).where(User.email == email.lower()))
    if not verify_password(password, user.hashed_password if user else None) or user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=INVALID_CREDENTIALS)
    return user


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, session: Session = Depends(get_session)) -> UserResponse:
    """Create an account with an Argon2 password hash."""
    statement = (
        insert(User)
        .values(
            email=payload.email.lower(),
            hashed_password=hash_password(payload.password),
            full_name=payload.full_name,
        )
        .on_conflict_do_nothing(index_elements=[User.email])
        .returning(User)
    )
    user = session.scalar(statement)
    if user is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    return UserResponse.model_validate(user)


@router.post("/login")
def login(payload: LoginRequest, session: Session = Depends(get_session)) -> TokenResponse:
    """Exchange credentials for a bearer token for API clients."""
    user = _authenticate(session, payload.email, payload.password)
    return TokenResponse(access_token=create_access_token(str(user.id)))


@router.post("/session", dependencies=[Depends(require_browser_header)])
def open_session(
    payload: LoginRequest, response: Response, session: Session = Depends(get_session)
) -> UserResponse:
    """Start a browser session and return the account profile."""
    user = _authenticate(session, payload.email, payload.password)
    settings = get_settings()
    response.set_cookie(
        SESSION_COOKIE,
        create_access_token(str(user.id), audience=SESSION_AUDIENCE),
        max_age=settings.access_token_minutes * 60,
        path="/api/v1",
        secure=settings.secure_session_cookie,
        httponly=True,
        samesite="strict",
    )
    return UserResponse.model_validate(user)


@router.get("/session")
def read_session(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Load the signed-in account on refresh."""
    return UserResponse.model_validate(current_user)


@router.delete("/session", status_code=204, dependencies=[Depends(require_browser_header)])
def close_session() -> Response:
    """Clear the browser session cookie."""
    response = Response(status_code=204)
    response.delete_cookie(
        SESSION_COOKIE,
        path="/api/v1",
        secure=get_settings().secure_session_cookie,
        httponly=True,
        samesite="strict",
    )
    return response


@router.post("/token", include_in_schema=False)
def token_form(
    form: OAuth2PasswordRequestForm = Depends(), session: Session = Depends(get_session)
) -> TokenResponse:
    """OAuth2 password flow for the OpenAPI authorize button."""
    user = _authenticate(session, form.username, form.password)
    return TokenResponse(access_token=create_access_token(str(user.id)))
