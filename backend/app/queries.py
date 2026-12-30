"""What more than one route needs: records with their names, timelines, and what a deletion affects."""

from datetime import date, datetime

from sqlalchemy import Connection, Table, func, insert, or_, select

from app import rules
from app.db import activities, contacts, deals, organizations
from app.schemas import not_found


def utc(time: datetime) -> str:
    """Times are stored without a time zone, so the Z is added here."""
    return time.isoformat() + "Z"


def get_or_404(connection: Connection, table: Table, id: int, kind: str) -> dict:
    row = (
        connection.execute(select(table).where(table.c.id == id))
        .mappings()
        .one_or_none()
    )
    if row is None:
        raise not_found(kind)
    return dict(row)


def add_row(connection: Connection, table: Table, values: dict) -> int:
    """Adds a row and returns its ID."""
    return connection.execute(
        insert(table).values(values).returning(table.c.id)
    ).scalar_one()


def list_organizations(connection: Connection, *where) -> list[dict]:
    people = (
        select(contacts.c.organization_id, func.count().label("contact_count"))
        .group_by(contacts.c.organization_id)
        .subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("open_deal_count"),
            func.sum(deals.c.value).label("open_value"),
        )
        .where(deals.c.stage.in_(rules.OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    query = (
        select(
            *organizations.c["id", "name", "website", "industry", "notes"],
            func.coalesce(people.c.contact_count, 0).label("contact_count"),
            func.coalesce(open_deals.c.open_deal_count, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.open_value, 0).label("open_value"),
        )
        .outerjoin(people, people.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .where(*where)
        .order_by(func.lower(organizations.c.name), organizations.c.id)
    )
    return [
        {**row, "open_value": int(row["open_value"])}
        for row in connection.execute(query).mappings()
    ]


def list_contacts(connection: Connection, *where) -> list[dict]:
    query = (
        select(
            *contacts.c[
                "id", "name", "email", "phone", "job_title", "status", "organization_id"
            ],
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(organizations, organizations.c.id == contacts.c.organization_id)
        .where(*where)
        .order_by(func.lower(contacts.c.name), contacts.c.id)
    )
    return [dict(row) for row in connection.execute(query).mappings()]


def list_deals(connection: Connection, *where) -> list[dict]:
    """Deals with their names, ordered by stage and then by place in the column."""
    query = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .join(organizations, organizations.c.id == deals.c.organization_id)
        .join(contacts, contacts.c.id == deals.c.contact_id)
        .where(*where)
        .order_by(deals.c.position, deals.c.id)
    )
    today = rules.today()
    found = [_deal(row, today) for row in connection.execute(query).mappings()]
    return sorted(found, key=lambda deal: rules.STAGES.index(deal["stage"]))


def _deal(row, today: date) -> dict:
    late = rules.days_late(row["stage"], row["expected_close_date"], today)
    return {
        "id": row["id"],
        "name": row["name"],
        "organization_id": row["organization_id"],
        "organization_name": row["organization_name"],
        "contact_id": row["contact_id"],
        "contact_name": row["contact_name"],
        "stage": row["stage"],
        "value": row["value"],
        "probability": row["probability"],
        "close_date": row["closed_on"] or row["expected_close_date"],
        "expected_close_date": row["expected_close_date"],
        "closed_on": row["closed_on"],
        "late": late > 0,
        "days_late": late,
        "position": row["position"],
    }


def timeline(
    connection: Connection, *where, order_by=None, limit: int | None = None
) -> list[dict]:
    """Activities, newest first unless another order is given.

    `deal` is set when the activity was logged on a deal, and `contact` is then the deal's main contact.
    """
    main_contact = contacts.alias()
    query = (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
            main_contact.c.id.label("main_contact_id"),
            main_contact.c.name.label("main_contact_name"),
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(deals, deals.c.id == activities.c.deal_id)
        .outerjoin(main_contact, main_contact.c.id == deals.c.contact_id)
        .outerjoin(
            organizations,
            organizations.c.id
            == func.coalesce(
                main_contact.c.organization_id, contacts.c.organization_id
            ),
        )
        .where(*where)
        .order_by(
            *(order_by or [activities.c.happened_at.desc(), activities.c.id.desc()])
        )
        .limit(limit)
    )
    return [_entry(row) for row in connection.execute(query).mappings()]


def _entry(row) -> dict:
    on_deal = row["deal_id"] is not None
    return {
        "id": row["id"],
        "type": row["type"],
        "description": row["description"],
        "happened_at": utc(row["happened_at"]),
        "follow_up_on": row["follow_up_on"],
        "follow_up_done": row["follow_up_done"],
        "from_stage": row["from_stage"],
        "to_stage": row["to_stage"],
        "contact": {
            "id": row["main_contact_id"] if on_deal else row["contact_id"],
            "name": row["main_contact_name"] if on_deal else row["contact_name"],
            "organization_name": row["organization_name"],
        },
        "deal": {"id": row["deal_id"], "name": row["deal_name"]} if on_deal else None,
    }


def contact_timeline(connection: Connection, contact_id: int) -> list[dict]:
    """A contact's own entries, and those on the deals where they're the main contact."""
    return timeline(
        connection,
        or_(activities.c.contact_id == contact_id, deals.c.contact_id == contact_id),
    )


def first_month(today: date) -> date:
    """The start of the 12 months on the dashboard: this month and the 11 before it."""
    return (
        date(today.year - 1, today.month + 1, 1)
        if today.month < 12
        else date(today.year, 1, 1)
    )


def won_revenue_on_dashboard(connection: Connection, *where) -> int:
    today = rules.today()
    query = select(func.coalesce(func.sum(deals.c.value), 0)).where(
        deals.c.stage == "Won",
        deals.c.closed_on >= first_month(today),
        deals.c.closed_on <= today,
        *where,
    )
    return int(connection.execute(query).scalar_one())


def count(connection: Connection, table: Table, *where) -> int:
    return connection.execute(
        select(func.count()).select_from(table).where(*where)
    ).scalar_one()


def named_deals(connection: Connection, *where) -> list[dict]:
    query = (
        select(*deals.c["id", "name"])
        .where(*where)
        .order_by(func.lower(deals.c.name), deals.c.id)
    )
    return [dict(row) for row in connection.execute(query).mappings()]


def plural(number: int, word: str) -> str:
    return f"{number:,} {word}{'' if number == 1 else 's'}"
