"""Activities' addresses: notes, calls and emails, and their follow-ups."""

from fastapi import APIRouter
from sqlalchemy import delete, update

from app import queries
from app.db import Transaction, activities, contacts, deals
from app.schemas import ActivityIn, ActivityPatch, Problem

router = APIRouter(prefix="/api/activities")


def editable(connection: Transaction, id: int) -> dict:
    activity = queries.get_or_404(connection, activities, id, "activity")
    if activity["type"] == "stage":
        raise Problem(
            409,
            "Stage changes are the deal's history, so they can't be edited or deleted.",
        )
    return activity


@router.post("", status_code=201)
def add(new: ActivityIn, connection: Transaction):
    if (new.contact_id is None) == (new.deal_id is None):
        raise Problem(422, "An activity belongs to one contact or one deal.")
    if new.contact_id is not None:
        queries.get_or_404(connection, contacts, new.contact_id, "contact")
    if new.deal_id is not None:
        queries.get_or_404(connection, deals, new.deal_id, "deal")
    values = new.changes()
    if values.get("follow_up_on") is None:
        values["follow_up_done"] = False
    id = queries.add_row(connection, activities, values)
    return queries.timeline(connection, activities.c.id == id)[0]


@router.patch("/{id}")
def edit(id: int, patch: ActivityPatch, connection: Transaction):
    activity = editable(connection, id)
    changes = patch.changes()
    follow_up_on = changes.get("follow_up_on", activity["follow_up_on"])
    if changes and follow_up_on is None:
        # Without a follow-up there's nothing to be done
        changes["follow_up_done"] = False
    elif follow_up_on != activity["follow_up_on"]:
        # A new date is a new follow-up, so it's open again unless the request says otherwise
        changes.setdefault("follow_up_done", False)
    if changes:
        connection.execute(
            update(activities).where(activities.c.id == id).values(changes)
        )
    return queries.timeline(connection, activities.c.id == id)[0]


@router.delete("/{id}", status_code=204)
def remove(id: int, connection: Transaction):
    editable(connection, id)
    connection.execute(delete(activities).where(activities.c.id == id))
