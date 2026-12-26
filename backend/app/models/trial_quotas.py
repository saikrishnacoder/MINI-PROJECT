"""PostgreSQL table for rolling per-client quotas shared by API workers."""

from sqlalchemy import Column, Float, String, Table, text
from sqlalchemy.dialects.postgresql import ARRAY

from app.models.base import Base

trial_quotas = Table(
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
