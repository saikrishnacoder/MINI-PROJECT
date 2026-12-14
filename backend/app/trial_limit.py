"""Rolling guest design quota, shared through the Upstash Redis REST API."""

import hmac
import logging
from collections import OrderedDict
from ipaddress import ip_address
from math import ceil
from time import monotonic
from uuid import uuid4

import httpx
from fastapi import Request

from app.config import Settings

logger = logging.getLogger(__name__)

LIMIT = 5
WINDOW = 60

# One atomic command across all API workers. Use Redis time so worker clock
# skew cannot change the window. Only accepted requests extend the key TTL.
_SLIDING_WINDOW = """
local clock = redis.call('TIME')
local now = clock[1] * 1000 + math.floor(clock[2] / 1000)
local window = tonumber(ARGV[1]) * 1000
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[2]) then
    local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
    return math.ceil((oldest[2] + window - now) / 1000)
end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window)
return 0
"""


def _peer(request: Request, vercel: bool) -> str:
    # Only use the platform-provided header inside Vercel. For other hosts
    # let the ASGI server resolve trusted proxies.
    if vercel and (header := request.headers.get("x-vercel-forwarded-for")):
        try:
            return str(ip_address(header.split(",")[0].strip()))
        except ValueError:
            pass
    return request.client.host if request.client else "unknown"


class TrialLimiter:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.local: OrderedDict[str, list[float]] = OrderedDict()

    async def retry_after(self, request: Request) -> int | None:
        """Return 0 to admit, seconds to wait, or None if unavailable."""
        settings = self.settings
        peer = _peer(request, settings.vercel)
        url = settings.upstash_redis_rest_url.strip()
        token = settings.upstash_redis_rest_token.strip()
        if (
            not url
            and not token
            and not settings.vercel
            and settings.environment.lower() in {"development", "test"}
        ):
            return self._local_wait(peer)
        if not url.startswith("https://") or not token:
            logger.error("Upstash rate limit configuration missing or invalid")
            return None

        digest = hmac.digest(token.encode(), peer.encode(), "sha256").hex()
        key = f"tenor:trial:{settings.environment}:{digest}"
        command = ["EVAL", _SLIDING_WINDOW, 1, key, WINDOW, LIMIT, uuid4().hex]
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                response = await client.post(
                    url, json=command, headers={"Authorization": f"Bearer {token}"}
                )
            response.raise_for_status()
            body = response.json()
            wait = body.get("result") if isinstance(body, dict) else None
            if type(wait) is int and 0 <= wait <= WINDOW and "error" not in body:
                return wait
        except (httpx.HTTPError, httpx.InvalidURL, ValueError):
            pass
        logger.warning("Upstash rate limit check failed")
        return None

    def _local_wait(self, peer: str) -> int:
        # Local development only. Ordered by last admission to bound memory.
        now = monotonic()
        while self.local and next(iter(self.local.values()))[-1] <= now - WINDOW:
            self.local.popitem(last=False)
        recent = [t for t in self.local.get(peer, []) if t > now - WINDOW]
        if len(recent) >= LIMIT:
            return ceil(recent[0] + WINDOW - now)
        if not recent and len(self.local) >= 10_000:
            return WINDOW
        self.local[peer] = [*recent, now]
        self.local.move_to_end(peer)
        return 0
