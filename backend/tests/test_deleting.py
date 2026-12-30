import pytest

from app import db, queries
from conftest import day


@pytest.fixture
def totals(client):
    def count():
        with client.app.state.engine.begin() as connection:
            return {
                name: queries.count(connection, getattr(db, name))
                for name in ["organizations", "contacts", "deals", "activities"]
            }

    return count


@pytest.fixture
def world(make):
    """An organization with two contacts and three deals, and another that has to be left alone."""
    organization = make.organization()
    dana, kofi = (
        make.contact(name, organization_id=organization["id"])
        for name in ["Dana Reyes", "Kofi Mensah"]
    )
    won = make.deal("Won", at=dana, stage="Won", value=300, close_date=day(-40))
    make.deal("Long ago", at=dana, stage="Won", value=5000, close_date=day(-400))
    open_deal = make.deal("Open", at=dana, value=700)
    make.activity(deal_id=won["id"])
    make.activity(deal_id=open_deal["id"])
    make.activity(contact_id=dana["id"])
    make.activity(contact_id=kofi["id"])
    make.activity(deal_id=make.deal("Bystander", stage="Won", value=11)["id"])
    return {
        "organization": organization,
        "dana": dana,
        "kofi": kofi,
        "won": won,
        "open": open_deal,
    }


def test_an_organization_takes_its_deals_and_leaves_its_contacts(
    world, get, client, totals
):
    address = f"/api/organizations/{world['organization']['id']}"
    assert client.get(f"{address}/deletion").json() == {
        "contacts": 2,
        "deals": 3,
        "activities": 2,
        "won_revenue": 300,
        "blocking_deals": [],
    }
    before, revenue = (
        totals(),
        sum(month["revenue"] for month in get("dashboard")["months"]),
    )
    assert client.delete(address).status_code == 204
    after = totals()
    assert {name: before[name] - after[name] for name in before} == {
        "organizations": 1,
        "contacts": 0,
        "deals": 3,
        "activities": 2,
    }
    assert (
        revenue - sum(month["revenue"] for month in get("dashboard")["months"]) == 300
    )
    assert get(f"contacts/{world['dana']['id']}")["organization_id"] is None
    assert len(get(f"contacts/{world['dana']['id']}")["timeline"]) == 1


def test_a_deal_takes_its_activities(world, client, totals):
    address = f"/api/deals/{world['won']['id']}"
    numbers = client.get(f"{address}/deletion").json()
    assert (numbers["activities"], numbers["won_revenue"]) == (1, 300)
    before = totals()
    assert client.delete(address).status_code == 204
    after = totals()
    assert {name: before[name] - after[name] for name in before} == {
        "organizations": 0,
        "contacts": 0,
        "deals": 1,
        "activities": 1,
    }
    assert client.get(address).status_code == 404


def test_a_main_contact_cannot_be_deleted_even_on_closed_deals(
    world, make, client, totals
):
    closed_only = make.deal("Closed", stage="Lost")
    before = totals()
    for contact_id, message in [
        (
            world["dana"]["id"],
            "Dana Reyes is the main contact on 3 deals. Choose another main contact for them first.",
        ),
        (
            closed_only["contact_id"],
            "Closed contact is the main contact on 1 deal. Choose another main contact for it first.",
        ),
    ]:
        reply = client.delete(f"/api/contacts/{contact_id}")
        assert (reply.status_code, reply.json()["message"]) == (409, message)
        assert (
            reply.json()["deals"]
            == client.get(f"/api/contacts/{contact_id}/deletion").json()[
                "blocking_deals"
            ]
        )
    assert totals() == before


def test_any_other_contact_takes_their_own_activities(world, client, totals):
    address = f"/api/contacts/{world['kofi']['id']}"
    assert client.get(f"{address}/deletion").json() == {
        "contacts": 0,
        "deals": 0,
        "activities": 1,
        "won_revenue": 0,
        "blocking_deals": [],
    }
    before = totals()
    assert client.delete(address).status_code == 204
    after = totals()
    assert {name: before[name] - after[name] for name in before} == {
        "organizations": 0,
        "contacts": 1,
        "deals": 0,
        "activities": 1,
    }


def test_an_activity_goes_alone(world, make, client, totals):
    activity = make.activity(deal_id=world["open"]["id"])
    before = totals()
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert totals() == before | {"activities": before["activities"] - 1}
