"""The four tables, where the database is, and how it's opened. Everything specific to SQLite stays in this file."""

import os
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    and_,
    create_engine,
    event,
    func,
    or_,
)

ROOT = Path(__file__).resolve().parents[2]

metadata = MetaData()


def created_at() -> Column:
    return Column("created_at", DateTime, nullable=False, default=func.now())


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("website", String),
    Column("industry", String),
    Column("notes", Text),
    created_at(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String),
    Column("phone", String),
    Column("job_title", String),
    Column(
        "organization_id",
        ForeignKey("organizations.id", ondelete="SET NULL"),
        index=True,
    ),
    Column("status", String, nullable=False),
    created_at(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column(
        "organization_id",
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    ),
    Column(
        "contact_id",
        ForeignKey("contacts.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column("stage", String, nullable=False, index=True),
    Column("value", BigInteger, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("expected_close_date", Date, nullable=False),
    Column("closed_on", Date),
    Column("lost_from", String),
    Column("position", Integer, nullable=False),
    created_at(),
)

_contact_id = Column(
    "contact_id", ForeignKey("contacts.id", ondelete="CASCADE"), index=True
)
_deal_id = Column("deal_id", ForeignKey("deals.id", ondelete="CASCADE"), index=True)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String, nullable=False),
    _contact_id,
    _deal_id,
    Column("description", Text),
    Column("happened_at", DateTime, nullable=False, index=True),
    Column("follow_up_on", Date),
    Column("follow_up_done", Boolean, nullable=False, default=False),
    Column("from_stage", String),
    Column("to_stage", String),
    created_at(),
    CheckConstraint(
        or_(
            and_(_contact_id.is_(None), _deal_id.is_not(None)),
            and_(_contact_id.is_not(None), _deal_id.is_(None)),
        ),
        name="one_contact_or_deal",
    ),
)


def database_path() -> Path:
    """data/accountable.db, or the file named by ACCOUNTABLE_DB. Neither depends on the current folder."""
    return ROOT / os.environ.get("ACCOUNTABLE_DB", "data/accountable.db")


def connect(path: Path) -> Engine:
    engine = create_engine(f"sqlite:///{path}", connect_args={"timeout": 30})

    @event.listens_for(engine, "connect")
    def on_connect(connection, _record):
        # Leave starting transactions to on_begin, below
        connection.isolation_level = None
        # SQLite checks the links between tables only when asked to
        connection.execute("PRAGMA foreign_keys = ON")

    @event.listens_for(engine, "begin")
    def on_begin(connection):
        # Take the write lock at the start, so that two changes at once can't overwrite each other
        connection.exec_driver_sql("BEGIN IMMEDIATE")

    return engine


def open_database(path: Path, fill: Callable[[Connection], None]) -> Engine:
    """Opens the database, building and filling it first if it's new.

    A new one is built under another name and renamed when it's complete, so an interrupted start leaves nothing behind
    that looks like a finished database.
    """
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        unfinished = path.with_name(path.name + ".new")
        for leftover in [unfinished, path.with_name(unfinished.name + "-journal")]:
            leftover.unlink(missing_ok=True)
        engine = connect(unfinished)
        try:
            with engine.begin() as connection:
                metadata.create_all(connection)
                fill(connection)
        finally:
            engine.dispose()
        unfinished.replace(path)
    return connect(path)


def _transaction(request: Request) -> Iterator[Connection]:
    with request.app.state.engine.begin() as connection:
        yield connection


# One transaction for each request. "function" saves it before the reply is sent, so a reply always means it's saved.
Transaction = Annotated[Connection, Depends(_transaction, scope="function")]
