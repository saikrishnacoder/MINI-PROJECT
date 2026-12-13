"""FastAPI application factory and ASGI entry point."""

import logging
from time import monotonic, perf_counter

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.config import get_settings
from app.schemas.projects import trial_input_error
from app.trial_limit import TrialLimiter

logger = logging.getLogger(__name__)
TRIAL_PATH = "/api/v1/trial/design"


def create_app() -> FastAPI:
    """Build the API application."""
    settings = get_settings()
    application = FastAPI(title=settings.app_name, version="0.1.0")

    auth_paths = {f"/api/v1/auth/{name}" for name in ("login", "token", "session", "register")}
    attempts: dict[tuple[str, str], int] = {}
    window = -1
    trial_limiter = TrialLimiter(settings)

    @application.middleware("http")
    async def protect_api(request: Request, call_next):
        nonlocal window
        path = request.url.path.rstrip("/")
        bucket = None
        if request.method == "POST" and path in auth_paths:
            bucket, limit = "auth", settings.auth_attempts_per_minute
        elif request.method == "POST" and path == "/api/v1/analytics/events":
            bucket, limit = "analytics", 120
        elif request.method == "POST" and path == TRIAL_PATH:
            wait = await trial_limiter.retry_after(request)
            if wait is None:
                return JSONResponse(
                    {"detail": "Design generation is temporarily unavailable. Try again shortly."},
                    status_code=503,
                    headers={"Cache-Control": "no-store", "Retry-After": "60"},
                )
            if wait:
                return JSONResponse(
                    {"detail": "Too many requests. Try again in a minute."},
                    status_code=429,
                    headers={"Cache-Control": "no-store", "Retry-After": str(wait)},
                )
        elif request.method == "POST" and path == "/api/v1/prototype-preview/feedback":
            bucket, limit = "prototype_feedback", 10
        elif request.method == "POST" and path == "/api/v1/prototype-preview/open":
            bucket, limit = "prototype_preview", 60
        elif request.method == "PUT" and path == "/api/v1/account/map":
            bucket, limit = "account_map", 60
        if bucket is not None:
            now = int(monotonic())
            current_window = now // 60
            if current_window != window:
                attempts.clear()
                window = current_window
            peer = request.client.host if request.client else "unknown"
            key = (peer, bucket)
            count = attempts.get(key, 0)
            window_at_capacity = not count and len(attempts) >= 10_000
            if count >= limit or window_at_capacity:
                message = (
                    "Too many authentication attempts. Try again shortly."
                    if bucket == "auth"
                    else "Too many requests. Try again shortly."
                )
                return JSONResponse(
                    {"detail": message},
                    status_code=429,
                    headers={"Retry-After": str(60 - now % 60), "Cache-Control": "no-store"},
                )
            attempts[key] = count + 1

        if not path.startswith("/api/v1/"):
            return await call_next(request)

        started = perf_counter()
        response_status = 500
        try:
            response = await call_next(request)
            response_status = response.status_code
        finally:
            elapsed_ms = (perf_counter() - started) * 1000
            if elapsed_ms >= settings.slow_request_ms or response_status >= 500:
                route = getattr(request.scope.get("route"), "path", "<unmatched>")
                logger.warning(
                    "API request method=%s route=%s status=%s duration_ms=%.1f",
                    request.method,
                    route,
                    response_status,
                    elapsed_ms,
                )
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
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
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(api_router)
    return application


app = create_app()
