from datetime import date

import pytest

from app import queries, rules
from conftest import day


@pytest.fixture(params=["patch", "move"])
def to_stage(request, client):
    """Changes a deal's stage each way there is, so that every test here proves they do the same."""

    def change(deal, stage):
        if request.param == "patch":
            reply = client.patch(f"/api/deals/{deal['id']}", json={"stage": stage})
        else:
            reply = client.post(
                f"/api/deals/{deal['id']}/move", json={"stage": stage, "after_id": None}
            )
        assert reply.status_code == 200, reply.text
        return reply.json()

    return change


def lost_from(client, deal):
    with client.app.state.engine.begin() as connection:
        from app.db import deals

        return queries.get_or_404(connection, deals, deal["id"], "deal")["lost_from"]


def history(get, deal):
    return [
        (entry["from_stage"], entry["to_stage"])
        for entry in get(f"deals/{deal['id']}")["timeline"]
    ]


def test_the_same_stage_changes_nothing(make, get, to_stage):
    deal = make.deal(probability=35)
    assert to_stage(deal, "New")["deal"] == deal
    assert history(get, deal) == []


@pytest.mark.parametrize("stage", rules.STAGES[1:])
def test_a_new_stage_brings_its_usual_probability(make, get, to_stage, stage):
    deal = make.deal(probability=35)
    after = to_stage(deal, stage)["deal"]
    assert (after["stage"], after["probability"]) == (
        stage,
        rules.USUAL_PROBABILITY[stage],
    )
    assert history(get, deal) == [("New", stage)]


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_closing_sets_the_close_date_and_reopening_restores_it(make, to_stage, stage):
    deal = make.deal(close_date=day(30))
    closed = to_stage(deal, stage)["deal"]
    assert (
        closed["close_date"],
        closed["closed_on"],
        closed["expected_close_date"],
    ) == (day(0), day(0), day(30))
    reopened = to_stage(deal, "Proposal")["deal"]
    assert (reopened["close_date"], reopened["closed_on"], reopened["probability"]) == (
        day(30),
        None,
        50,
    )


def test_from_won_to_lost_closes_it_again_today(make, to_stage, client):
    deal = make.deal(stage="Won", close_date=day(-20))
    after = to_stage(deal, "Lost")["deal"]
    assert (after["close_date"], after["probability"]) == (day(0), 0)
    assert lost_from(client, deal) == "Negotiation"


def test_lost_remembers_the_open_stage_it_left(make, to_stage, client):
    deal = make.deal(stage="Qualified")
    to_stage(deal, "Lost")
    assert lost_from(client, deal) == "Qualified"
    to_stage(deal, "New")
    assert lost_from(client, deal) is None


def test_winning_makes_the_main_contact_a_customer_once(make, get, to_stage):
    deal = make.deal()
    contact = {"id": deal["contact_id"], "name": deal["contact_name"]}
    assert to_stage(deal, "Won")["new_customer"] == contact
    assert get(f"contacts/{contact['id']}")["status"] == "customer"
    assert to_stage(deal, "Negotiation")["new_customer"] is None
    assert get(f"contacts/{contact['id']}")["status"] == "customer"
    assert to_stage(deal, "Won")["new_customer"] is None


def test_a_probability_set_by_hand_stays_until_the_stage_changes(
    make, client, to_stage
):
    deal = make.deal()
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 65})
    edited = client.patch(f"/api/deals/{deal['id']}", json={"name": "Renamed"}).json()[
        "deal"
    ]
    assert edited["probability"] == 65
    assert to_stage(deal, "Qualified")["deal"]["probability"] == 25


def test_the_change_goes_to_the_top_of_its_new_column(make, column, to_stage):
    make.deal("Old", stage="Proposal")
    to_stage(make.deal("Moved"), "Proposal")
    assert column("Proposal") == ["Moved", "Old"]


def test_won_and_lost_stay_at_100_and_0(make, client):
    for stage, fixed in [("Won", 100), ("Lost", 0)]:
        deal = make.deal(stage=stage, probability=40)
        assert deal["probability"] == fixed
        edited = client.patch(
            f"/api/deals/{deal['id']}", json={"probability": 40}
        ).json()["deal"]
        assert edited["probability"] == fixed


def test_what_the_form_showed_is_what_is_saved(make, client):
    deal = make.deal()
    reopened = client.patch(
        f"/api/deals/{deal['id']}",
        json={"stage": "Proposal", "probability": 60, "close_date": day(9)},
    ).json()["deal"]
    assert (reopened["probability"], reopened["expected_close_date"]) == (60, day(9))
    won = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "Won", "close_date": day(-2)}
    ).json()["deal"]
    assert (won["closed_on"], won["expected_close_date"]) == (day(-2), day(9))


def test_a_new_main_contact_saved_with_a_win_becomes_the_customer(make, client):
    deal = make.deal()
    other = make.contact("Sam Hill", organization_id=deal["organization_id"])
    reply = client.patch(
        f"/api/deals/{deal['id']}", json={"stage": "Won", "contact_id": other["id"]}
    ).json()
    assert reply["new_customer"] == {"id": other["id"], "name": "Sam Hill"}


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_adding_a_closed_deal(make, get, client, stage):
    deal = make.deal(stage=stage, close_date=day(-4))
    assert (deal["closed_on"], deal["expected_close_date"]) == (day(-4), day(-4))
    assert history(get, deal) == []
    assert lost_from(client, deal) == ("New" if stage == "Lost" else None)
    assert get(f"contacts/{deal['contact_id']}")["status"] == (
        "customer" if stage == "Won" else "lead"
    )


def test_adding_a_won_deal_reports_the_new_customer(make, client):
    contact = make.contact(organization_id=make.organization()["id"])
    body = {
        "name": "Sign",
        "organization_id": contact["organization_id"],
        "contact_id": contact["id"],
    }
    body |= {"stage": "Won", "value": 5, "close_date": day(0)}
    assert client.post("/api/deals", json=body).json()["new_customer"] == {
        "id": contact["id"],
        "name": "Dana Reyes",
    }


def test_a_failure_partway_changes_nothing(make, get, client, monkeypatch):
    make.deal("Neighbor", stage="Won")
    deal = make.deal()
    before = get("deals"), get(f"deals/{deal['id']}"), get("contacts")
    monkeypatch.setattr(rules, "make_customer", lambda *_: 1 / 0)
    client_that_replies = type(client)(
        client.app, base_url="http://127.0.0.1", raise_server_exceptions=False
    )
    reply = client_that_replies.post(
        f"/api/deals/{deal['id']}/move", json={"stage": "Won"}
    )
    assert (reply.status_code, reply.json()["message"]) == (
        500,
        "Something went wrong and nothing was changed. Try again.",
    )
    assert (get("deals"), get(f"deals/{deal['id']}"), get("contacts")) == before


def test_a_wrong_close_date_undoes_the_whole_edit(make, get, client):
    deal = make.deal()
    before = get(f"deals/{deal['id']}")
    reply = client.patch(
        f"/api/deals/{deal['id']}",
        json={"name": "New name", "stage": "Won", "close_date": day(1)},
    )
    assert reply.json()["fields"] == {
        "close_date": "A closed deal's close date can't be in the future."
    }
    assert get(f"deals/{deal['id']}") == before


def test_the_close_date_is_the_day_it_closed(make, client, clock):
    deal = make.deal()
    clock(date(2027, 4, 2))
    assert (
        client.patch(f"/api/deals/{deal['id']}", json={"stage": "Lost"}).json()["deal"][
            "close_date"
        ]
        == "2027-04-02"
    )
