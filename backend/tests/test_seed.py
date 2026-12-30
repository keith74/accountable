import io
import re
from datetime import date, datetime, timedelta
from itertools import pairwise

import pytest
from fastapi.testclient import TestClient

from app import db, queries, rules, seed
from app.main import app

DAYS = [
    date(2027, 1, 1),
    date(2028, 2, 29),
    date(2027, 3, 1),
    date(2027, 8, 31),
    date(2027, 6, 16),
]


@pytest.fixture
def sample(database):
    """The app, filled with the sample data because its database is new."""
    with TestClient(app, base_url="http://127.0.0.1") as client:
        yield lambda address: client.get(f"/api/{address}").json()


@pytest.fixture(params=DAYS, ids=str)
def today(request, clock):
    clock(request.param)
    return request.param


def counts(path):
    engine = db.connect(path)
    with engine.begin() as connection:
        found = [
            queries.count(connection, table)
            for table in [db.organizations, db.contacts, db.deals, db.activities]
        ]
    engine.dispose()
    return found


@pytest.fixture
def answer(monkeypatch):
    """What's typed at the keyboard. Nothing at all means nobody's there."""
    return lambda text: monkeypatch.setattr("sys.stdin", io.StringIO(text))


def test_wins_in_at_least_10_of_12_months(today, sample):
    months = sample("dashboard")["months"]
    assert sum(month["count"] > 0 for month in months) >= 10
    assert months[-1]["count"] > 0
    assert all(
        15_000 < month["revenue"] < 100_000 for month in months if month["count"]
    )


def test_open_deals_at_every_stage_and_4_late(today, sample):
    board = sample("dashboard")
    assert all(stage["count"] >= 3 for stage in board["stages"])
    assert len(board["late_deals"]) == 4
    dates = [
        date.fromisoformat(deal["close_date"])
        for deal in sample("deals")
        if deal["stage"] in rules.OPEN_STAGES
    ]
    assert max(dates) <= today + timedelta(days=92)
    assert max(dates) > today + timedelta(days=60)


def test_follow_ups(today, sample):
    due = [
        (date.fromisoformat(entry["follow_up_on"]) - today).days
        for entry in sample("dashboard")["follow_ups"]
    ]
    assert sum(days < 0 for days in due) == 5
    assert sum(days == 0 for days in due) == 2
    assert sum(0 < days <= 14 for days in due) == 8
    assert len(due) == 15


def test_history_never_contradicts_itself(today, sample):
    """Nothing is in the future, each deal's stage changes join up, and closed deals closed on the day of their last one."""
    for deal in sample("deals"):
        moves = [
            entry
            for entry in sample(f"deals/{deal['id']}")["timeline"]
            if entry["type"] == "stage"
        ][::-1]
        for before, after in pairwise(moves):
            assert before["to_stage"] == after["from_stage"]
            assert before["happened_at"] <= after["happened_at"]
        if moves:
            assert moves[-1]["to_stage"] == deal["stage"]
        if deal["closed_on"]:
            assert date.fromisoformat(deal["closed_on"]) <= today
    now = rules.now().isoformat()
    assert all(
        entry["happened_at"][:-1] <= now
        for contact in sample("contacts")
        for entry in sample(f"contacts/{contact['id']}")["timeline"]
    )


def test_sizes(sample, database):
    organizations, contacts, deals, activities = counts(database)
    assert (organizations, contacts, deals) == (25, 60, 45)
    assert 140 <= activities <= 160
    assert (
        len({organization["industry"] for organization in sample("organizations")}) == 8
    )
    assert {contact["status"] for contact in sample("contacts")} == {
        "lead",
        "qualified",
        "customer",
    }


def test_lost_from_different_stages(sample):
    engine = app.state.engine
    with engine.begin() as connection:
        lost_from = {
            row.lost_from
            for row in connection.execute(db.deals.select())
            if row.stage == "Lost"
        }
    assert lost_from == set(rules.OPEN_STAGES)


def test_every_open_deal_has_its_contact_at_its_organization(sample):
    at = {contact["id"]: contact["organization_id"] for contact in sample("contacts")}
    assert all(
        at[deal["contact_id"]] == deal["organization_id"] for deal in sample("deals")
    )


def test_nobody_is_real(sample):
    for organization in sample("organizations"):
        assert re.fullmatch(r"https://[a-z]+\.example\.com", organization["website"])
    phones = [contact["phone"] for contact in sample("contacts")]
    assert all(re.fullmatch(r"\(\d{3}\) 555-01\d\d", phone) for phone in phones)
    assert len(set(phones)) == len(phones)
    assert all(
        re.fullmatch(r"[a-z.]+@([a-z]+\.)?example\.com", contact["email"])
        for contact in sample("contacts")
    )


def test_the_same_records_each_time(database, sample):
    before = (
        sample("deals"),
        sample("contacts"),
        sample("organizations"),
        sample("dashboard"),
    )
    assert seed.main(["--yes"]) == 0
    assert (
        sample("deals"),
        sample("contacts"),
        sample("organizations"),
        sample("dashboard"),
    ) == before


def test_reset_while_the_app_is_running(sample, database, answer, capsys):
    client_changes = db.connect(database)
    with client_changes.begin() as connection:
        connection.execute(db.organizations.insert().values(name="Mine"))
        connection.execute(
            db.contacts.delete().where(db.contacts.c.organization_id.is_(None))
        )
    client_changes.dispose()
    answer("yes\n")
    assert seed.main([]) == 0
    said = capsys.readouterr().out
    assert str(database) in said
    assert re.search(
        r"26 organizations, 52 contacts, 45 deals and 1\d\d activities\.", said
    )
    assert len(sample("organizations")) == 25
    assert len(sample("contacts")) == 60


def test_empty_while_the_app_is_running(sample, answer, capsys):
    answer("yes\n")
    assert seed.main(["--empty"]) == 0
    assert "25 organizations, 60 contacts, 45 deals and" in capsys.readouterr().out
    assert [sample(kind) for kind in ["organizations", "contacts", "deals"]] == [
        [],
        [],
        [],
    ]


@pytest.mark.parametrize("typed", ["no\n", "y\n", "YES\n", "yes please\n", "\n", ""])
@pytest.mark.parametrize("options", [[], ["--empty"]])
def test_any_other_answer_changes_nothing(
    database, sample, answer, capsys, typed, options
):
    before = database.read_bytes()
    answer(typed)
    assert seed.main(options) == 1
    assert "Nothing was changed." in capsys.readouterr().out
    assert database.read_bytes() == before


def test_yes_skips_the_question(sample, database, answer):
    answer("")
    assert seed.main(["--empty", "--yes"]) == 0
    assert counts(database) == [0, 0, 0, 0]


@pytest.mark.parametrize(("options", "organizations"), [([], 25), (["--empty"], 0)])
def test_a_new_database_has_nothing_to_ask_about(
    database, answer, options, organizations
):
    answer("")
    assert seed.main(options) == 0
    assert counts(database)[0] == organizations


def test_early_in_the_morning_nothing_is_in_the_future(clock, sample):
    morning = datetime(2027, 3, 1, 0, 1)
    clock(date(2027, 3, 1), morning)
    assert seed.main(["--yes"]) == 0
    assert all(
        entry["happened_at"][:-1] <= morning.isoformat()
        for entry in sample("dashboard")["recent"]
    )
