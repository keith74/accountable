"""Organizations' addresses."""

from fastapi import APIRouter
from sqlalchemy import delete, select, update

from app import queries
from app.db import Transaction, activities, contacts, deals, organizations
from app.schemas import OrganizationIn, OrganizationPatch

router = APIRouter(prefix="/api/organizations")


def details(connection: Transaction, id: int) -> dict:
    queries.get_or_404(connection, organizations, id, "organization")
    return {
        **queries.list_organizations(connection, organizations.c.id == id)[0],
        "contacts": queries.list_contacts(connection, contacts.c.organization_id == id),
        "deals": queries.list_deals(connection, deals.c.organization_id == id),
    }


@router.get("")
def list_all(connection: Transaction):
    return queries.list_organizations(connection)


@router.post("", status_code=201)
def add(new: OrganizationIn, connection: Transaction):
    id = queries.add_row(connection, organizations, new.changes())
    return details(connection, id)


@router.get("/{id}")
def get_one(id: int, connection: Transaction):
    return details(connection, id)


@router.patch("/{id}")
def edit(id: int, patch: OrganizationPatch, connection: Transaction):
    queries.get_or_404(connection, organizations, id, "organization")
    if changes := patch.changes():
        connection.execute(
            update(organizations).where(organizations.c.id == id).values(changes)
        )
    return details(connection, id)


@router.get("/{id}/deletion")
def deletion(id: int, connection: Transaction):
    queries.get_or_404(connection, organizations, id, "organization")
    its_deals = select(deals.c.id).where(deals.c.organization_id == id)
    return {
        "contacts": queries.count(
            connection, contacts, contacts.c.organization_id == id
        ),
        "deals": queries.count(connection, deals, deals.c.organization_id == id),
        "activities": queries.count(
            connection, activities, activities.c.deal_id.in_(its_deals)
        ),
        "won_revenue": queries.won_revenue_on_dashboard(
            connection, deals.c.organization_id == id
        ),
        "blocking_deals": [],
    }


@router.delete("/{id}", status_code=204)
def remove(id: int, connection: Transaction):
    """The database deletes its deals and their activities, and leaves its contacts with no organization."""
    queries.get_or_404(connection, organizations, id, "organization")
    connection.execute(delete(organizations).where(organizations.c.id == id))
