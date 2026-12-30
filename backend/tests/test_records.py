import pytest

from conftest import day, wrong_fields


def test_add_edit_and_read_an_organization(make, get, client):
    made = make.organization(
        "  Harbor & Pine  ",
        website="example.com",
        industry="Retail",
        notes="Two showrooms",
    )
    assert (made["name"], made["website"], made["industry"], made["notes"]) == (
        "Harbor & Pine",
        "https://example.com",
        "Retail",
        "Two showrooms",
    )
    edited = client.patch(
        f"/api/organizations/{made['id']}", json={"industry": "", "name": "Harbor"}
    ).json()
    assert (edited["name"], edited["industry"], edited["website"]) == (
        "Harbor",
        None,
        "https://example.com",
    )
    assert get(f"organizations/{made['id']}") == edited


def test_add_edit_and_read_a_contact(make, get, client):
    organization = make.organization()
    made = make.contact(
        email="dana@example.com",
        phone="555-0101",
        job_title="Buyer",
        organization_id=organization["id"],
        status="qualified",
    )
    assert (made["email"], made["organization_name"], made["status"]) == (
        "dana@example.com",
        "Coastline Outfitters",
        "qualified",
    )
    edited = client.patch(
        f"/api/contacts/{made['id']}", json={"status": "customer", "phone": None}
    ).json()
    assert (edited["status"], edited["phone"], edited["email"]) == (
        "customer",
        None,
        "dana@example.com",
    )
    assert get(f"contacts/{made['id']}") == edited


def test_add_edit_and_read_a_deal(make, get, client):
    made = make.deal(value=12500, probability=35)
    assert (made["value"], made["probability"], made["close_date"], made["stage"]) == (
        12500,
        35,
        day(30),
        "New",
    )
    edited = client.patch(
        f"/api/deals/{made['id']}", json={"value": 0, "close_date": day(-1)}
    ).json()["deal"]
    assert (
        edited["value"],
        edited["close_date"],
        edited["late"],
        edited["probability"],
    ) == (0, day(-1), True, 35)
    assert {**edited, "timeline": []} == get(f"deals/{made['id']}")


def test_every_missing_field_is_named(client):
    assert set(wrong_fields(client.post("/api/organizations", json={}))) == {"name"}
    assert set(wrong_fields(client.post("/api/contacts", json={}))) == {
        "name",
        "status",
    }
    assert set(wrong_fields(client.post("/api/deals", json={}))) == {
        "name",
        "stage",
        "value",
        "close_date",
    }
    assert set(wrong_fields(client.post("/api/activities", json={}))) == {
        "type",
        "description",
        "happened_at",
    }


@pytest.mark.parametrize(
    ("field", "value", "message"),
    [
        ("name", "   ", "Enter a name."),
        ("name", None, "Enter a name."),
        ("name", "x" * 201, "Keep this under 200 characters."),
        ("website", "not a site", "Enter a web address, such as example.com."),
        ("website", "javascript:alert(1)", "Enter a web address, such as example.com."),
        (
            "website",
            "javascript://example.com/%0aalert(1)",
            "Enter a web address, such as example.com.",
        ),
        (
            "website",
            "data:text/html,hello.there",
            "Enter a web address, such as example.com.",
        ),
        ("website", "ftp://example.com", "Enter a web address, such as example.com."),
        ("website", "someone@example.com", "Enter a web address, such as example.com."),
        ("website", "example", "Enter a web address, such as example.com."),
    ],
)
def test_organization_checks(make, get, client, field, value, message):
    made = make.organization()
    assert wrong_fields(
        client.patch(f"/api/organizations/{made['id']}", json={field: value})
    ) == {field: message}
    assert wrong_fields(
        client.post("/api/organizations", json={"name": "New", field: value})
    ) == {field: message}
    assert [organization["name"] for organization in get("organizations")] == [
        "Coastline Outfitters"
    ]


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("example.com", "https://example.com"),
        ("http://shop.example.com/a?b=c", "http://shop.example.com/a?b=c"),
        ("example.com:8080/path", "https://example.com:8080/path"),
        ("", None),
    ],
)
def test_websites(make, typed, saved):
    assert make.organization(website=typed)["website"] == saved


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("name", ""),
        ("status", "friend"),
        ("status", None),
        ("email", "dana"),
        ("email", "dana@example"),
        ("email", "a b@example.com"),
    ],
)
def test_contact_checks(make, client, field, value):
    made = make.contact()
    assert set(
        wrong_fields(client.patch(f"/api/contacts/{made['id']}", json={field: value}))
    ) == {field}


def test_a_contact_needs_a_real_organization(make, client):
    assert "organization_id" in wrong_fields(
        client.post(
            "/api/contacts", json={"name": "A", "status": "lead", "organization_id": 9}
        )
    )
    assert make.contact()["organization_id"] is None


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("name", ""),
        ("stage", "Sold"),
        ("value", -1),
        ("value", 12.5),
        ("value", "12500"),
        ("value", True),
        ("value", 1_000_000_001),
        ("value", None),
        ("probability", -1),
        ("probability", 101),
        ("probability", 50.5),
        ("close_date", "soon"),
        ("close_date", "2027-02-30"),
        ("close_date", "0027-03-10"),
        ("close_date", None),
        ("organization_id", None),
        ("contact_id", None),
    ],
)
def test_deal_checks(make, get, client, field, value):
    made = make.deal()
    before = get("deals")
    assert set(
        wrong_fields(client.patch(f"/api/deals/{made['id']}", json={field: value}))
    ) == {field}
    assert get("deals") == before


def test_an_open_deal_needs_a_probability(make, client):
    contact = make.contact(organization_id=make.organization()["id"])
    body = {
        "name": "A",
        "organization_id": contact["organization_id"],
        "contact_id": contact["id"],
        "stage": "New",
    }
    assert set(
        wrong_fields(
            client.post("/api/deals", json={**body, "value": 1, "close_date": day(1)})
        )
    ) == {"probability"}


def test_a_closed_deals_date_is_not_in_the_future(make, client):
    deal = make.deal(stage="Won", close_date=day(0))
    assert set(
        wrong_fields(
            client.patch(f"/api/deals/{deal['id']}", json={"close_date": day(1)})
        )
    ) == {"close_date"}
    corrected = client.patch(
        f"/api/deals/{deal['id']}", json={"close_date": day(-7)}
    ).json()["deal"]
    assert (corrected["closed_on"], corrected["expected_close_date"]) == (
        day(-7),
        day(0),
    )
    body = {
        "name": "A",
        "organization_id": deal["organization_id"],
        "contact_id": deal["contact_id"],
    }
    body |= {"stage": "Lost", "value": 1, "close_date": day(1)}
    assert set(wrong_fields(client.post("/api/deals", json=body))) == {"close_date"}


def test_unknown_fields_are_refused(client):
    assert set(
        wrong_fields(client.post("/api/organizations", json={"name": "A", "id": 7}))
    ) == {"id"}


def test_two_records_can_have_the_same_name(make, get):
    for _ in range(2):
        make.organization("Twin")
        make.contact("Twin")
        make.deal("Twin")
    assert [
        len([r for r in get(kind) if r["name"] == "Twin"])
        for kind in ["organizations", "contacts", "deals"]
    ] == [2, 2, 2]


def test_counts_and_open_value(make, get):
    organization = make.organization()
    contact = make.contact(organization_id=organization["id"])
    make.contact("Kofi", organization_id=organization["id"])
    make.deal("A", at=contact, value=100)
    make.deal("B", at=contact, value=250, stage="Negotiation")
    make.deal("C", at=contact, value=999, stage="Won")
    make.organization("Quiet")
    counts = {
        o["name"]: (o["contact_count"], o["open_deal_count"], o["open_value"])
        for o in get("organizations")
    }
    assert counts == {"Coastline Outfitters": (2, 2, 350), "Quiet": (0, 0, 0)}


def test_each_record_lists_its_linked_records(make, get):
    contact = make.contact(organization_id=make.organization()["id"])
    deal = make.deal(at=contact)
    make.deal("Somewhere else")
    organization = get(f"organizations/{contact['organization_id']}")
    assert [c["id"] for c in organization["contacts"]] == [contact["id"]]
    assert [d["id"] for d in organization["deals"]] == [deal["id"]]
    assert [d["id"] for d in get(f"contacts/{contact['id']}")["deals"]] == [deal["id"]]


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_a_missing_record(client, kind):
    for reply in [
        client.get(f"/api/{kind}/999"),
        client.get(f"/api/{kind}/999/deletion"),
        client.patch(f"/api/{kind}/999", json={"name": "A"}),
        client.delete(f"/api/{kind}/999"),
    ]:
        assert reply.status_code == 404
        assert (
            reply.json()["message"]
            == f"This {kind[:-1]} doesn't exist. It may have been deleted."
        )
