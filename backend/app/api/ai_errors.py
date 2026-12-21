"""Translate provider failures into consistent API responses."""

from fastapi import HTTPException, status

from app.ai.client import AIProviderError, AIProviderRateLimit, AIProviderTimeout


def provider_http_error(error: AIProviderError, *, detail: str | None = None) -> HTTPException:
    if isinstance(error, AIProviderRateLimit):
        code = status.HTTP_429_TOO_MANY_REQUESTS
    elif isinstance(error, AIProviderTimeout):
        code = status.HTTP_504_GATEWAY_TIMEOUT
    else:
        code = status.HTTP_502_BAD_GATEWAY
    headers = {"Retry-After": error.retry_after_header} if error.retry_after_header else None
    return HTTPException(status_code=code, detail=detail or str(error), headers=headers)
