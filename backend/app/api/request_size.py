"""Bound incoming API payloads before the JSON or form parser buffers them."""

from fastapi import HTTPException
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

ACCOUNT_BYTES = 16 * 1024
API_BYTES = 2 * 1024 * 1024
TOO_LARGE = "Request body is too large."


class RequestSizeLimit:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith("/api/v1/"):
            await self.app(scope, receive, send)
            return
        path = scope["path"].rstrip("/")
        # Account deletion includes one ownership decision for every project.
        small = (
            path.startswith("/api/v1/auth/") and path != "/api/v1/auth/account/delete"
        ) or path in {
            "/api/v1/error-reports",
            "/api/v1/analytics/events",
        }
        limit = ACCOUNT_BYTES if small else API_BYTES
        lengths = [value for key, value in scope["headers"] if key == b"content-length"]
        if lengths:
            raw = lengths[0].strip()
            if len(lengths) != 1 or not raw.isdigit() or len(raw) > 20:
                response = JSONResponse({"detail": "Invalid content length."}, status_code=400)
                await response(scope, receive, send)
                return
            if int(raw) > limit:
                response = JSONResponse({"detail": TOO_LARGE}, status_code=413)
                await response(scope, receive, send)
                return

        remaining = limit

        async def bounded_receive() -> Message:
            nonlocal remaining
            message = await receive()
            if message["type"] == "http.request":
                remaining -= len(message.get("body", b""))
                if remaining < 0:
                    raise HTTPException(status_code=413, detail=TOO_LARGE)
            return message

        await self.app(scope, bounded_receive, send)
