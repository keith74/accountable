import pytest

from conftest import day, wrong_fields


@pytest.fixture
def body():
    return {
        "name": "Sign",
        "stage": "New",
        "value": 100,
        "probability": 10,
        "close_date": day(5),
    }


@pytest.fixture
def moved(make, client):
    """A closed deal whose main contact has since moved to another organization."""
    deal = make.deal(stage="Won")
    client.patch(
        f"/api/contacts/{deal['contact_id']}",
        json={"organization_id": make.organization("Elsewhere")["id"]},
    )
    return deal


def test_the_contact_has_to_be_at_the_organization_when_adding(make, get, client, body):
    here, there = make.organization("Here"), make.organization("There")
    stranger, loner = (
        make.contact("Sam Hill", organization_id=there["id"]),
        make.contact("Ada Bright"),
    )
    for contact in [stranger, loner]:
        reply = client.post(
            "/api/deals",
            json={**body, "organization_id": here["id"], "contact_id": contact["id"]},
        )
        assert wrong_fields(reply) == {
            "contact_id": f"{contact['name']} isn't at this organization. Choose someone who is."
        }
    assert get("deals") == []


def test_both_are_required_and_have_to_exist(make, client, body):
    here = make.organization()
    assert set(wrong_fields(client.post("/api/deals", json=body))) == {
        "organization_id"
    }
    assert set(
        wrong_fields(client.post("/api/deals", json={**body, "organization_id": 999}))
    ) == {"organization_id"}
    assert set(
        wrong_fields(
            client.post("/api/deals", json={**body, "organization_id": here["id"]})
        )
    ) == {"contact_id"}
    reply = client.post(
        "/api/deals", json={**body, "organization_id": here["id"], "contact_id": 999}
    )
    assert set(wrong_fields(reply)) == {"contact_id"}


def test_changing_either_one_checks_both(make, client):
    deal = make.deal()
    other = make.contact("Sam Hill", organization_id=make.organization("There")["id"])
    for change in [
        {"organization_id": other["organization_id"]},
        {"contact_id": other["id"]},
    ]:
        assert set(
            wrong_fields(client.patch(f"/api/deals/{deal['id']}", json=change))
        ) == {"contact_id"}
    both = {"organization_id": other["organization_id"], "contact_id": other["id"]}
    after = client.patch(f"/api/deals/{deal['id']}", json=both).json()["deal"]
    assert (after["organization_name"], after["contact_name"]) == ("There", "Sam Hill")


def test_a_closed_deal_can_be_edited_after_its_contact_has_moved(moved, client):
    after = client.patch(
        f"/api/deals/{moved['id']}", json={"value": 5, "close_date": day(-3)}
    )
    assert after.status_code == 200
    assert after.json()["deal"]["contact_id"] == moved["contact_id"]


def test_an_open_deal_cannot(moved, client):
    client.patch(f"/api/deals/{moved['id']}", json={"stage": "Proposal"})
    assert set(
        wrong_fields(client.patch(f"/api/deals/{moved['id']}", json={"value": 5}))
    ) == {"contact_id"}


def test_new_names_are_saved_with_the_deal(get, client, body):
    reply = client.post(
        "/api/deals",
        json={
            **body,
            "new_organization_name": "Bright Co",
            "new_contact_name": "Ada Bright",
        },
    )
    deal = reply.json()["deal"]
    assert (deal["organization_name"], deal["contact_name"]) == (
        "Bright Co",
        "Ada Bright",
    )
    contact = get(f"contacts/{deal['contact_id']}")
    assert (contact["status"], contact["organization_id"]) == (
        "lead",
        deal["organization_id"],
    )


def test_a_new_contact_at_an_existing_organization_when_editing(make, get, client):
    deal = make.deal()
    after = client.patch(
        f"/api/deals/{deal['id']}", json={"new_contact_name": "Ada Bright"}
    ).json()["deal"]
    assert (
        get(f"contacts/{after['contact_id']}")["organization_id"]
        == deal["organization_id"]
    )


def test_new_names_are_not_saved_if_the_deal_fails(get, client, body):
    names = {"new_organization_name": "Bright Co", "new_contact_name": "Ada Bright"}
    assert set(
        wrong_fields(client.post("/api/deals", json={**body, **names, "stage": "Won"}))
    ) == {"close_date"}
    assert set(
        wrong_fields(
            client.post(
                "/api/deals", json={**body, "new_organization_name": "Bright Co"}
            )
        )
    ) == {"contact_id"}
    assert (get("organizations"), get("contacts"), get("deals")) == ([], [], [])
