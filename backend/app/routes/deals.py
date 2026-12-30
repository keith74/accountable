"""Deals' addresses, and moving a card on the pipeline."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import bindparam, delete, select, update

from app import queries, rules
from app.db import Transaction, activities, contacts, deals, organizations
from app.schemas import DealIn, DealPatch, Move, wrong_field

router = APIRouter(prefix="/api/deals")


def details(connection: Transaction, id: int) -> dict:
    queries.get_or_404(connection, deals, id, "deal")
    return {
        **queries.list_deals(connection, deals.c.id == id)[0],
        "timeline": queries.timeline(connection, activities.c.deal_id == id),
    }


def saved(connection: Transaction, id: int, new_customer: dict | None) -> dict:
    """The reply to every change: the deal, and its main contact if they've just become a customer."""
    return {
        "deal": queries.list_deals(connection, deals.c.id == id)[0],
        "new_customer": new_customer,
    }


def save_links(
    connection: Transaction,
    changes: dict,
    organization_id: int | None,
    contact_id: int | None,
) -> tuple[int, int]:
    """Adds an organization or contact given by name, and returns the deal's organization and main contact."""
    if name := changes.pop("new_organization_name", None):
        organization_id = queries.add_row(connection, organizations, {"name": name})
    else:
        organization_id = changes.pop("organization_id", organization_id)
    if organization_id is None:
        raise wrong_field("organization_id", "Choose an organization.")
    if not queries.count(
        connection, organizations, organizations.c.id == organization_id
    ):
        raise wrong_field(
            "organization_id", "This organization doesn't exist. Choose another."
        )

    if name := changes.pop("new_contact_name", None):
        contact_id = queries.add_row(
            connection,
            contacts,
            {"name": name, "organization_id": organization_id, "status": "lead"},
        )
    else:
        contact_id = changes.pop("contact_id", contact_id)
    if contact_id is None:
        raise wrong_field("contact_id", "Choose a main contact.")
    return organization_id, contact_id


def check_contact_is_there(
    connection: Transaction, organization_id: int, contact_id: int
) -> None:
    contact = (
        connection.execute(select(contacts).where(contacts.c.id == contact_id))
        .mappings()
        .one_or_none()
    )
    if contact is None:
        raise wrong_field("contact_id", "This contact doesn't exist. Choose another.")
    if contact["organization_id"] != organization_id:
        raise wrong_field(
            "contact_id",
            f"{contact['name']} isn't at this organization. Choose someone who is.",
        )


def check_not_in_future(closed_on: date) -> None:
    if closed_on > rules.today():
        raise wrong_field(
            "close_date", "A closed deal's close date can't be in the future."
        )


@router.get("")
def list_all(connection: Transaction):
    return queries.list_deals(connection)


@router.post("", status_code=201)
def add(new: DealIn, connection: Transaction):
    changes = new.changes()
    organization_id, contact_id = save_links(connection, changes, None, None)
    check_contact_is_there(connection, organization_id, contact_id)

    still_open = rules.is_open(new.stage)
    if still_open and "probability" not in changes:
        raise wrong_field("probability", "Enter a probability.")
    if not still_open:
        check_not_in_future(new.close_date)

    rules.make_room_at_top(connection, new.stage)
    id = queries.add_row(
        connection,
        deals,
        {
            "name": new.name,
            "organization_id": organization_id,
            "contact_id": contact_id,
            "stage": new.stage,
            "value": new.value,
            "probability": new.probability
            if still_open
            else rules.USUAL_PROBABILITY[new.stage],
            "expected_close_date": new.close_date,
            "closed_on": None if still_open else new.close_date,
            "lost_from": "New" if new.stage == "Lost" else None,
            "position": 0,
        },
    )
    new_customer = (
        rules.make_customer(connection, contact_id) if new.stage == "Won" else None
    )
    return saved(connection, id, new_customer)


@router.get("/{id}")
def get_one(id: int, connection: Transaction):
    return details(connection, id)


@router.patch("/{id}")
def edit(id: int, patch: DealPatch, connection: Transaction):
    deal = queries.get_or_404(connection, deals, id, "deal")
    changes = patch.changes()
    stage = changes.pop("stage", deal["stage"])
    edited = bool(changes)

    organization_id, contact_id = save_links(
        connection, changes, deal["organization_id"], deal["contact_id"]
    )
    links_changed = (organization_id, contact_id) != (
        deal["organization_id"],
        deal["contact_id"],
    )
    # A closed deal keeps a contact who has since moved. So does one that's reopened, until something else is edited.
    if links_changed or (
        edited and (rules.is_open(deal["stage"]) or rules.is_open(stage))
    ):
        check_contact_is_there(connection, organization_id, contact_id)

    probability = changes.pop("probability", None)
    close_date = changes.pop("close_date", None)
    values = {**changes, "organization_id": organization_id, "contact_id": contact_id}
    connection.execute(update(deals).where(deals.c.id == id).values(values))

    new_customer = rules.change_stage(
        connection, {**deal, **values}, stage, rules.today(), rules.now()
    )

    # These come after the stage, so that what the form showed is what's saved
    after = {}
    if probability is not None and rules.is_open(stage):
        after["probability"] = probability
    if close_date is not None and rules.is_open(stage):
        after["expected_close_date"] = close_date
    elif close_date is not None:
        check_not_in_future(close_date)
        after["closed_on"] = close_date
    if after:
        connection.execute(update(deals).where(deals.c.id == id).values(after))
    return saved(connection, id, new_customer)


@router.post("/{id}/move")
def move(id: int, to: Move, connection: Transaction):
    deal = queries.get_or_404(connection, deals, id, "deal")
    column = list(
        connection.execute(
            select(*deals.c["id", "position"])
            .where(deals.c.stage == to.stage, deals.c.id != id)
            .order_by(deals.c.position, deals.c.id)
        ).mappings()
    )
    order = [other["id"] for other in column]
    if to.after_id is not None and to.after_id not in order:
        raise wrong_field(
            "after_id", "The pipeline has changed since you moved this deal. Try again."
        )

    new_customer = rules.change_stage(
        connection, deal, to.stage, rules.today(), rules.now()
    )

    order.insert(0 if to.after_id is None else order.index(to.after_id) + 1, id)
    connection.execute(
        update(deals)
        .where(deals.c.id == bindparam("deal"))
        .values(position=bindparam("place")),
        [{"deal": deal_id, "place": place} for place, deal_id in enumerate(order)],
    )
    return saved(connection, id, new_customer)


@router.get("/{id}/deletion")
def deletion(id: int, connection: Transaction):
    queries.get_or_404(connection, deals, id, "deal")
    return {
        "contacts": 0,
        "deals": 0,
        "activities": queries.count(connection, activities, activities.c.deal_id == id),
        "won_revenue": queries.won_revenue_on_dashboard(connection, deals.c.id == id),
        "blocking_deals": [],
    }


@router.delete("/{id}", status_code=204)
def remove(id: int, connection: Transaction):
    """The database deletes its activities."""
    queries.get_or_404(connection, deals, id, "deal")
    connection.execute(delete(deals).where(deals.c.id == id))
