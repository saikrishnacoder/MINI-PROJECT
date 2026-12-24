"""Rolling per-client quotas shared by deployed API workers."""

import hmac
import logging
from collections import OrderedDict
from ipaddress import ip_address
from math import ceil
from time import monotonic
from uuid import UUID, uuid4

import httpx
from fastapi import Request
from sqlalchemy import Column, Float, String, Table, text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.exc import SQLAlchemyError
from starlette.concurrency import run_in_threadpool

from app.config import Settings
from app.db import Base, SessionLocal

logger = logging.getLogger(__name__)

WINDOW = 60
Table(
    "trial_quotas",
    Base.metadata,
    Column("peer_key", String(64), primary_key=True),
    Column(
        "admissions",
        ARRAY(Float(precision=53)),
        nullable=False,
        server_default=text("'{}'::double precision[]"),
    ),
    Column("last_admission", Float(precision=53), nullable=False, server_default="0", index=True),
)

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


def _postgres_wait(key: str, limit: int) -> int:
    with SessionLocal.begin() as session:
        session.execute(text("SET LOCAL statement_timeout = '3s'"))
        recent = session.scalar(
            text(
                "INSERT INTO trial_quotas (peer_key) VALUES (:key) "
                "ON CONFLICT (peer_key) DO UPDATE SET peer_key = EXCLUDED.peer_key "
                "RETURNING admissions"
            ),
            {"key": key},
        )
        now = session.scalar(text("SELECT extract(epoch FROM clock_timestamp())::float8"))
        recent = [admission for admission in recent if admission > now - WINDOW]
        if len(recent) >= limit:
            return ceil(recent[0] + WINDOW - now)
        session.execute(
            text(
                "UPDATE trial_quotas SET admissions = :recent, last_admission = :now "
                "WHERE peer_key = :key"
            ),
            {"key": key, "recent": [*recent, now], "now": now},
        )
        # A bounded cleanup keeps expired buckets from accumulating without a cron job.
        if uuid4().int % 64 == 0:
            session.execute(
                text(
                    "DELETE FROM trial_quotas WHERE peer_key IN ("
                    "SELECT peer_key FROM trial_quotas WHERE last_admission <= :expired "
                    "ORDER BY last_admission LIMIT 256 FOR UPDATE SKIP LOCKED)"
                ),
                {"expired": now - WINDOW},
            )
        return 0


class RequestLimiter:
    """Independent rolling windows. Only the guest design quota can use Upstash."""

    def __init__(self, settings: Settings, bucket: str, limit: int):
        self.bucket = bucket
        self.limit = limit
        self.settings = settings
        self.local: OrderedDict[str, list[float]] = OrderedDict()

    async def retry_after(self, request: Request, *, account_id: UUID | None = None) -> int | None:
        """Return 0 to admit, seconds to wait, or None if unavailable."""
        settings = self.settings
        peer = f"account:{account_id}" if account_id else _peer(request, settings.vercel)
        url = settings.upstash_redis_rest_url.strip()
        token = settings.upstash_redis_rest_token.strip()
        if self.bucket in {"analytics", "error_reports"}:
            # Optional telemetry must not require a database write.
            return self._local_wait(peer)
        if self.bucket != "trial" or (not url and not token):
            if not settings.deployed:
                return self._local_wait(peer)
            digest = hmac.digest(
                settings.jwt_secret.encode(),
                f"tenor:{self.bucket}:{settings.environment}:{peer}".encode(),
                "sha256",
            ).hex()
            try:
                return await run_in_threadpool(_postgres_wait, digest, self.limit)
            except SQLAlchemyError:
                logger.error("Postgres rate limit check failed bucket=%s", self.bucket)
                return None
        if not url.startswith("https://") or not token:
            logger.error("Upstash rate limit configuration missing or invalid")
            return None

        digest = hmac.digest(token.encode(), peer.encode(), "sha256").hex()
        key = f"tenor:trial:{settings.environment}:{digest}"
        command = ["EVAL", _SLIDING_WINDOW, 1, key, WINDOW, self.limit, uuid4().hex]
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
        # Ordered by last admission to bound per-worker memory.
        now = monotonic()
        while self.local and next(iter(self.local.values()))[-1] <= now - WINDOW:
            self.local.popitem(last=False)
        recent = [t for t in self.local.get(peer, []) if t > now - WINDOW]
        if len(recent) >= self.limit:
            return ceil(recent[0] + WINDOW - now)
        if not recent and len(self.local) >= 10_000:
            return WINDOW
        self.local[peer] = [*recent, now]
        self.local.move_to_end(peer)
        return 0
