import pytest

from conftest import day, wrong_fields

BODY = {
    "type": "call",
    "description": "Asked about price",
    "happened_at": "2027-03-10T10:00:00Z",
}


def test_linked_to_exactly_one_contact_or_deal(make, client):
    deal = make.deal()
    for links in [{}, {"contact_id": deal["contact_id"], "deal_id": deal["id"]}]:
        assert client.post("/api/activities", json={**BODY, **links}).status_code == 422
    for links in [{"contact_id": 999}, {"deal_id": 999}]:
        assert client.post("/api/activities", json={**BODY, **links}).status_code == 404


def test_times_are_stored_in_utc_and_end_in_z(make):
    contact = make.contact()
    entry = make.activity(
        contact_id=contact["id"], happened_at="2027-03-10T09:15:00-05:00"
    )
    assert entry["happened_at"] == "2027-03-10T14:15:00Z"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("happened_at", "2027-03-10T15:31:00Z"),
        ("happened_at", "2027-03-10T15:31:00+00:00"),
        ("happened_at", "2027-03-10T10:00:00"),
        ("happened_at", "yesterday"),
        ("description", "  "),
        ("type", "stage"),
        ("follow_up_on", "soon"),
    ],
)
def test_checks(make, client, field, value):
    contact = make.contact()
    made = make.activity(contact_id=contact["id"])
    reply = client.post(
        "/api/activities", json={**BODY, "contact_id": contact["id"], field: value}
    )
    assert set(wrong_fields(reply)) == {field}
    assert set(
        wrong_fields(client.patch(f"/api/activities/{made['id']}", json={field: value}))
    ) == {field}


def test_a_follow_up_is_done_and_not_done_again(make, get, client):
    entry = make.activity(contact_id=make.contact()["id"], follow_up_on=day(2))
    address = f"/api/activities/{entry['id']}"
    assert entry["follow_up_done"] is False
    assert (
        client.patch(address, json={"follow_up_done": True}).json()["follow_up_done"]
        is True
    )
    assert get("dashboard")["follow_ups"] == []
    assert (
        client.patch(address, json={"follow_up_done": False}).json()["follow_up_done"]
        is False
    )
    assert len(get("dashboard")["follow_ups"]) == 1


def test_removing_the_follow_up_leaves_nothing_done(make, client):
    entry = make.activity(
        contact_id=make.contact()["id"], follow_up_on=day(2), follow_up_done=True
    )
    after = client.patch(
        f"/api/activities/{entry['id']}", json={"follow_up_on": None}
    ).json()
    assert (after["follow_up_on"], after["follow_up_done"]) == (None, False)


def test_a_new_date_opens_a_done_follow_up_again(make, get, client):
    entry = make.activity(
        contact_id=make.contact()["id"], follow_up_on=day(-1), follow_up_done=True
    )
    address = f"/api/activities/{entry['id']}"
    # Other edits, and the same date again, leave it done
    for change in [{"description": "Rang them"}, {"follow_up_on": day(-1)}]:
        assert client.patch(address, json=change).json()["follow_up_done"] is True
    after = client.patch(address, json={"follow_up_on": day(7)}).json()
    assert (after["follow_up_on"], after["follow_up_done"]) == (day(7), False)
    assert [each["id"] for each in get("dashboard")["follow_ups"]] == [entry["id"]]
    # Unless the same request says it's done
    assert (
        client.patch(
            address, json={"follow_up_on": day(8), "follow_up_done": True}
        ).json()["follow_up_done"]
        is True
    )


def test_editing(make, client):
    entry = make.activity(contact_id=make.contact()["id"])
    after = client.patch(
        f"/api/activities/{entry['id']}",
        json={"type": "email", "description": "Sent it"},
    ).json()
    assert (after["type"], after["description"], after["happened_at"]) == (
        "email",
        "Sent it",
        entry["happened_at"],
    )
    assert (
        client.patch("/api/activities/999", json={"type": "email"}).status_code == 404
    )


def test_stage_entries_cannot_be_edited_or_deleted(make, get, client):
    deal = make.deal()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Proposal"})
    [entry] = get(f"deals/{deal['id']}")["timeline"]
    assert (entry["type"], entry["description"], entry["happened_at"]) == (
        "stage",
        None,
        "2027-03-10T15:30:00Z",
    )
    address = f"/api/activities/{entry['id']}"
    assert client.patch(address, json={"description": "No"}).status_code == 409
    assert client.delete(address).status_code == 409
    assert get(f"deals/{deal['id']}")["timeline"] == [entry]


def test_newest_first(make, get):
    contact = make.contact()
    for hour, text in [
        (9, "first"),
        (14, "last"),
        (11, "middle"),
        (11, "middle, logged later"),
    ]:
        make.activity(
            contact_id=contact["id"],
            description=text,
            happened_at=f"2027-03-10T{hour:02}:00:00Z",
        )
    texts = [
        entry["description"] for entry in get(f"contacts/{contact['id']}")["timeline"]
    ]
    assert texts == ["last", "middle, logged later", "middle", "first"]


def test_a_contacts_timeline_follows_the_main_contact(make, get, client):
    deal = make.deal()
    old = deal["contact_id"]
    new = make.contact("Sam Hill", organization_id=deal["organization_id"])
    make.activity(contact_id=old, description="on the contact")
    entry = make.activity(deal_id=deal["id"], description="on the deal")
    assert entry["deal"] == {"id": deal["id"], "name": deal["name"]}

    def texts(contact_id):
        return {
            e["description"]: e["deal"] and e["deal"]["name"]
            for e in get(f"contacts/{contact_id}")["timeline"]
        }

    assert texts(old) == {"on the contact": None, "on the deal": "Flagship store"}
    assert texts(new["id"]) == {}
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": new["id"]})
    assert texts(old) == {"on the contact": None}
    assert texts(new["id"]) == {"on the deal": "Flagship store"}
    assert [e["description"] for e in get(f"deals/{deal['id']}")["timeline"]] == [
        "on the deal"
    ]
