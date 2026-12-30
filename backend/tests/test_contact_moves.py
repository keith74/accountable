import pytest


@pytest.fixture
def elsewhere(make):
    return make.organization("Elsewhere")


def change_organization(client, deal, organization_id):
    return client.patch(
        f"/api/contacts/{deal['contact_id']}", json={"organization_id": organization_id}
    )


def test_refused_with_an_open_deal_and_lists_the_deals(make, get, client, elsewhere):
    first = make.deal("Taproom refit")
    contact = get(f"contacts/{first['contact_id']}")
    second = make.deal("Bar stools", at=contact, stage="Negotiation")
    make.deal("Old sign", at=contact, stage="Won")
    for target in [elsewhere["id"], None]:
        reply = change_organization(client, first, target)
        assert reply.status_code == 409
        assert reply.json()["message"] == (
            "Taproom refit contact is the main contact on 2 open deals. Choose another main contact for them first."
        )
        assert reply.json()["deals"] == [
            {"id": deal["id"], "name": deal["name"]} for deal in [second, first]
        ]
    assert get(f"contacts/{first['contact_id']}") == get(
        f"contacts/{first['contact_id']}"
    ) | {"organization_id": first["organization_id"]}


def test_other_changes_are_fine_with_an_open_deal(make, client):
    deal = make.deal()
    same = {"organization_id": deal["organization_id"], "job_title": "Owner"}
    assert (
        client.patch(f"/api/contacts/{deal['contact_id']}", json=same).json()[
            "job_title"
        ]
        == "Owner"
    )


def test_allowed_with_only_closed_deals_which_keep_the_contact(
    make, get, client, elsewhere
):
    deal = make.deal(stage="Lost")
    assert (
        change_organization(client, deal, elsewhere["id"]).json()["organization_name"]
        == "Elsewhere"
    )
    kept = get(f"deals/{deal['id']}")
    assert (kept["contact_id"], kept["organization_id"]) == (
        deal["contact_id"],
        deal["organization_id"],
    )


@pytest.mark.parametrize("how", ["patch", "move"])
def test_a_reopened_deal_keeps_them_until_it_is_edited(make, client, elsewhere, how):
    deal = make.deal(stage="Lost")
    change_organization(client, deal, elsewhere["id"])
    address = f"/api/deals/{deal['id']}"
    if how == "move":
        reopened = client.post(f"{address}/move", json={"stage": "Proposal"})
    else:
        reopened = client.patch(address, json={"stage": "Proposal"})
    assert reopened.json()["deal"]["contact_id"] == deal["contact_id"]
    assert client.patch(address, json={"name": "Second try"}).json()[
        "fields"
    ].keys() == {"contact_id"}
    replacement = make.contact("Sam Hill", organization_id=deal["organization_id"])
    assert (
        client.patch(
            address, json={"name": "Second try", "contact_id": replacement["id"]}
        ).status_code
        == 200
    )


def test_allowed_once_the_deal_has_another_main_contact(make, client, elsewhere):
    deal = make.deal()
    replacement = make.contact("Sam Hill", organization_id=deal["organization_id"])
    client.patch(f"/api/deals/{deal['id']}", json={"contact_id": replacement["id"]})
    assert change_organization(client, deal, elsewhere["id"]).status_code == 200
