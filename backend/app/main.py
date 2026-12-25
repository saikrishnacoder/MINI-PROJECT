"""FastAPI application factory and ASGI entry point."""

import logging
import os
import re
from pathlib import Path
from time import perf_counter
from traceback import extract_tb
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.request_size import RequestSizeLimit
from app.api.router import api_router
from app.config import get_settings
from app.rate_limit import RequestLimiter
from app.schemas.projects import trial_input_error

logger = logging.getLogger(__name__)
TRIAL_PATH = "/api/v1/trial/design"


def create_app() -> FastAPI:
    """Build the API application."""
    settings = get_settings()
    application = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        openapi_url=None if settings.deployed else "/openapi.json",
    )
    application.add_middleware(RequestSizeLimit)
    application.state.account_limits = {
        "project_ai": RequestLimiter(settings, "project_ai", settings.project_ai_per_minute),
        "invitation_send": RequestLimiter(settings, "invitation_send", 10),
    }
    revision = os.getenv("VERCEL_GIT_COMMIT_SHA") or os.getenv("GITHUB_SHA", "")
    release = revision if re.fullmatch("[0-9a-f]{40}", revision) else "local"

    auth = RequestLimiter(settings, "auth", settings.auth_attempts_per_minute)
    limits = {
        **{
            ("POST", f"/api/v1/auth/{name}"): auth
            for name in (
                "login",
                "token",
                "session",
                "register",
                "password/reset",
                "password/change",
                "activity/clear",
                "account/delete",
                "mfa/setup",
                "mfa/enable",
                "mfa/recovery-codes",
                "mfa/disable",
            )
        },
        ("POST", "/api/v1/auth/verify-email"): RequestLimiter(settings, "verify_email", 5),
        **{
            ("POST", f"/api/v1/auth/{name}"): RequestLimiter(settings, "auth_mail", 5)
            for name in ("verification/request", "password/request")
        },
        ("POST", "/api/v1/invitations/accept"): RequestLimiter(settings, "invitation_accept", 20),
        ("POST", "/api/v1/error-reports"): RequestLimiter(settings, "error_reports", 10),
        ("POST", TRIAL_PATH): RequestLimiter(settings, "trial", 5),
        ("POST", "/api/v1/analytics/events"): RequestLimiter(settings, "analytics", 120),
        ("POST", "/api/v1/prototype-preview/feedback"): RequestLimiter(
            settings, "prototype_feedback", 10
        ),
        ("POST", "/api/v1/prototype-preview/open"): RequestLimiter(
            settings, "prototype_preview", 60
        ),
        ("PUT", "/api/v1/account/map"): RequestLimiter(settings, "account_map", 60),
    }

    async def dispatch(request: Request, path: str, call_next):
        limiter = limits.get((request.method, path))
        if limiter:
            wait = await limiter.retry_after(request)
            if wait is None:
                message = (
                    "Design generation is temporarily unavailable."
                    if path == TRIAL_PATH
                    else "Service temporarily unavailable."
                )
                return JSONResponse(
                    {"detail": message}, status_code=503, headers={"Retry-After": "60"}
                )
            if wait:
                message = (
                    "Too many authentication attempts." if limiter is auth else "Too many requests."
                )
                return JSONResponse(
                    {"detail": message}, status_code=429, headers={"Retry-After": str(wait)}
                )
        return await call_next(request)

    @application.middleware("http")
    async def protect_api(request: Request, call_next):
        path = request.url.path.rstrip("/")
        if not path.startswith("/api/v1/"):
            return await call_next(request)
        request_id = uuid4().hex
        request.state.request_id = request_id
        request.state.release = release
        started = perf_counter()
        failure = None
        try:
            response = await dispatch(request, path, call_next)
        except Exception as exc:
            if not settings.deployed:
                raise
            # Driver exceptions can contain SQL parameters and submitted text.
            # Keep only the exception class and code location for deployed requests.
            frame = extract_tb(exc.__traceback__)[-1]
            failure = f"{type(exc).__name__}@{Path(frame.filename).name}:{frame.lineno}"
            response = JSONResponse(
                {"detail": "The request could not be completed."}, status_code=500
            )

        elapsed_ms = (perf_counter() - started) * 1000
        if elapsed_ms >= settings.slow_request_ms or response.status_code >= 500:
            route = getattr(request.scope.get("route"), "path", None)
            if not route:
                route = path if (request.method, path) in limits else "<unmatched>"
            log = logger.error if response.status_code >= 500 else logger.warning
            log(
                "API request id=%s method=%s route=%s status=%s duration_ms=%.1f "
                "failure=%s release=%s",
                request_id,
                request.method,
                route,
                response.status_code,
                elapsed_ms,
                failure,
                release,
            )
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Tenor-Release"] = release
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=(), payment=()"
        )
        if settings.deployed:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        response.headers["Server-Timing"] = f"api;dur={elapsed_ms:.1f}"
        return response

    @application.exception_handler(RequestValidationError)
    async def redact_validation_input(request: Request, exc: RequestValidationError):
        if request.url.path.rstrip("/") == TRIAL_PATH:
            return JSONResponse({"detail": trial_input_error(exc.errors()[0])}, status_code=400)
        # FastAPI's default 422 response echoes rejected fields, including passwords.
        details = [
            {key: error[key] for key in ("loc", "type", "msg") if key in error}
            for error in exc.errors()
        ]
        return JSONResponse({"detail": details}, status_code=422)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Tenor-Request"],
        expose_headers=["X-Request-ID", "Retry-After"],
    )

    application.include_router(api_router)
    return application


app = create_app()
