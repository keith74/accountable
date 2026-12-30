from concurrent.futures import ThreadPoolExecutor

import pytest

from conftest import day, wrong_fields


@pytest.fixture
def move(client):
    return lambda deal, stage, after=None: client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": stage, "after_id": after and after["id"]},
    )


@pytest.fixture
def cards(make):
    """A column with A, B, C and D from the top, all at New."""
    at = make.contact(organization_id=make.organization()["id"])
    return {name: make.deal(name, at=at) for name in "DCBA"}


def test_to_the_top_middle_and_end_of_its_own_column(cards, move, column):
    a, b, d = cards["A"], cards["B"], cards["D"]
    for deal, after, expected in [
        (d, None, "DABC"),
        (d, b, "ABDC"),
        (a, cards["C"], "BDCA"),
        (a, None, "ABDC"),
    ]:
        assert move(deal, "New", after).status_code == 200
        assert "".join(column("New")) == expected


def test_into_another_column(cards, move, column):
    move(cards["A"], "Proposal")
    assert (column("New"), column("Proposal")) == (["B", "C", "D"], ["A"])
    move(cards["B"], "Proposal", cards["A"])
    move(cards["C"], "Proposal", cards["A"])
    assert (column("New"), column("Proposal")) == (["D"], ["A", "C", "B"])


def test_the_column_is_numbered_from_0(cards, move, get):
    move(cards["C"], "New")
    assert [deal["position"] for deal in get("deals")] == [0, 1, 2, 3]


def test_hidden_older_deals_keep_their_order(make, move, column):
    at = make.contact(organization_id=make.organization()["id"])
    names = [("old 2", -200), ("recent 2", -5), ("old 1", -100), ("recent 1", -3)]
    won = {
        name: make.deal(name, at=at, stage="Won", close_date=day(closed))
        for name, closed in names
    }
    assert column("Won") == ["recent 1", "old 1", "recent 2", "old 2"]
    # The board shows only the recent ones, so the card above is always one of those
    new = make.deal("new", at=at)
    move(new, "Won", won["recent 1"])
    assert column("Won") == ["recent 1", "new", "old 1", "recent 2", "old 2"]
    move(new, "Won", won["recent 2"])
    assert column("Won") == ["recent 1", "old 1", "recent 2", "new", "old 2"]


def test_a_wrong_card_above_changes_nothing(cards, make, move, get):
    elsewhere = make.deal("Elsewhere", stage="Proposal")
    before = get("deals")
    for after in [elsewhere, cards["A"], {"id": 999}]:
        assert "after_id" in wrong_fields(move(cards["A"], "New", after))
    assert "stage" in wrong_fields(move(cards["A"], "Sold"))
    assert get("deals") == before


def test_a_new_deal_goes_to_the_top(cards, make, column):
    make.deal("E")
    assert column("New") == ["E", "A", "B", "C", "D"]


def test_a_missing_deal(move):
    assert move({"id": 999}, "New").status_code == 404


def test_moves_at_the_same_moment_are_all_kept(cards, make, move, get, column):
    at = {
        "id": cards["A"]["contact_id"],
        "organization_id": cards["A"]["organization_id"],
    }
    more = [make.deal(f"{number}", at=at) for number in range(20)]
    with ThreadPoolExecutor(8) as pool:
        replies = list(pool.map(lambda deal: move(deal, "Proposal"), more))
    assert [reply.status_code for reply in replies] == [200] * 20
    assert sorted(column("Proposal")) == sorted(deal["name"] for deal in more)
    assert [
        deal["position"] for deal in get("deals") if deal["stage"] == "Proposal"
    ] == list(range(20))
