"""The rules every part of the app shares: stages, today's date, late deals, expected revenue and changing a stage."""

from collections.abc import Iterable, Mapping
from datetime import UTC, date, datetime

from sqlalchemy import Connection, insert, select, update

from app.db import activities, contacts, deals

OPEN_STAGES = ["New", "Qualified", "Proposal", "Negotiation"]
CLOSED_STAGES = ["Won", "Lost"]
STAGES = [*OPEN_STAGES, *CLOSED_STAGES]
USUAL_PROBABILITY = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}


def today() -> date:
    """Today on the computer running Accountable. Look at this again before deploying to a server that uses UTC."""
    return date.today()


def now() -> datetime:
    """The current time in UTC, without a time zone, which is how times are stored."""
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def days_late(stage: str, expected_close_date: date, today: date) -> int:
    """How many days an open deal is past its expected close date. 0 means it isn't late."""
    return max(0, (today - expected_close_date).days) if is_open(stage) else 0


def expected_revenue(deals: Iterable[Mapping]) -> int:
    """Value x probability, added up in whole numbers and rounded once, with halves up. lib/board.ts does the same."""
    return (sum(deal["value"] * deal["probability"] for deal in deals) + 50) // 100


def make_room_at_top(connection: Connection, stage: str) -> None:
    """Moves a column's deals down one, so that another can go in at 0."""
    connection.execute(
        update(deals)
        .where(deals.c.stage == stage)
        .values(position=deals.c.position + 1)
    )


def make_customer(connection: Connection, contact_id: int) -> dict | None:
    """Makes a contact a customer. Returns their id and name if that's a change."""
    contact = (
        connection.execute(select(contacts).where(contacts.c.id == contact_id))
        .mappings()
        .one()
    )
    if contact["status"] == "customer":
        return None
    connection.execute(
        update(contacts).where(contacts.c.id == contact_id).values(status="customer")
    )
    return {"id": contact["id"], "name": contact["name"]}


def change_stage(
    connection: Connection, deal: Mapping, new_stage: str, today: date, now: datetime
) -> dict | None:
    """The only code that changes a deal's stage. Returns the main contact if they've just become a customer."""
    old_stage = deal["stage"]
    if new_stage == old_stage:
        return None

    lost_from = None
    if new_stage == "Lost":
        lost_from = old_stage if is_open(old_stage) else "Negotiation"

    make_room_at_top(connection, new_stage)
    connection.execute(
        update(deals)
        .where(deals.c.id == deal["id"])
        .values(
            stage=new_stage,
            probability=USUAL_PROBABILITY[new_stage],
            closed_on=None if is_open(new_stage) else today,
            lost_from=lost_from,
            position=0,
        )
    )
    connection.execute(
        insert(activities).values(
            type="stage",
            deal_id=deal["id"],
            from_stage=old_stage,
            to_stage=new_stage,
            happened_at=now,
        )
    )
    return make_customer(connection, deal["contact_id"]) if new_stage == "Won" else None
