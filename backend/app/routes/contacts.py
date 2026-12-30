"""Contacts' addresses."""

from fastapi import APIRouter
from sqlalchemy import delete, update

from app import queries, rules
from app.db import Transaction, activities, contacts, deals, organizations
from app.schemas import ContactIn, ContactPatch, Problem, wrong_field

router = APIRouter(prefix="/api/contacts")


def details(connection: Transaction, id: int) -> dict:
    queries.get_or_404(connection, contacts, id, "contact")
    return {
        **queries.list_contacts(connection, contacts.c.id == id)[0],
        "deals": queries.list_deals(connection, deals.c.contact_id == id),
        "timeline": queries.contact_timeline(connection, id),
    }


def check_organization(connection: Transaction, id: int | None) -> None:
    if id is not None and not queries.count(
        connection, organizations, organizations.c.id == id
    ):
        raise wrong_field(
            "organization_id", "This organization doesn't exist. Choose another."
        )


@router.get("")
def list_all(connection: Transaction):
    return queries.list_contacts(connection)


@router.post("", status_code=201)
def add(new: ContactIn, connection: Transaction):
    check_organization(connection, new.organization_id)
    id = queries.add_row(connection, contacts, new.changes())
    return details(connection, id)


@router.get("/{id}")
def get_one(id: int, connection: Transaction):
    return details(connection, id)


@router.patch("/{id}")
def edit(id: int, patch: ContactPatch, connection: Transaction):
    contact = queries.get_or_404(connection, contacts, id, "contact")
    changes = patch.changes()
    if (
        changes.get("organization_id", contact["organization_id"])
        != contact["organization_id"]
    ):
        check_organization(connection, changes["organization_id"])
        blocking = queries.named_deals(
            connection, deals.c.contact_id == id, deals.c.stage.in_(rules.OPEN_STAGES)
        )
        if blocking:
            raise Problem(
                409,
                f"{contact['name']} is the main contact on {queries.plural(len(blocking), 'open deal')}. "
                f"Choose another main contact for {'it' if len(blocking) == 1 else 'them'} first.",
                deals=blocking,
            )
    if changes:
        connection.execute(update(contacts).where(contacts.c.id == id).values(changes))
    return details(connection, id)


@router.get("/{id}/deletion")
def deletion(id: int, connection: Transaction):
    queries.get_or_404(connection, contacts, id, "contact")
    return {
        "contacts": 0,
        "deals": 0,
        "activities": queries.count(
            connection, activities, activities.c.contact_id == id
        ),
        "won_revenue": 0,
        "blocking_deals": queries.named_deals(connection, deals.c.contact_id == id),
    }


@router.delete("/{id}", status_code=204)
def remove(id: int, connection: Transaction):
    """The database deletes the activities logged on them."""
    contact = queries.get_or_404(connection, contacts, id, "contact")
    if blocking := queries.named_deals(connection, deals.c.contact_id == id):
        raise Problem(
            409,
            f"{contact['name']} is the main contact on {queries.plural(len(blocking), 'deal')}. "
            f"Choose another main contact for {'it' if len(blocking) == 1 else 'them'} first.",
            deals=blocking,
        )
    connection.execute(delete(contacts).where(contacts.c.id == id))
