import pytest

from conftest import day


@pytest.fixture
def funnel(get):
    return lambda: [step["value"] for step in get("dashboard")["funnel"]]


@pytest.mark.parametrize(
    ("stage", "expected"),
    [
        ("New", [1, 0, 0, 0, 0]),
        ("Qualified", [1, 1, 0, 0, 0]),
        ("Proposal", [1, 1, 1, 0, 0]),
        ("Negotiation", [1, 1, 1, 1, 0]),
        ("Won", [1, 1, 1, 1, 1]),
    ],
)
def test_how_far_a_deal_has_reached(make, funnel, stage, expected):
    make.deal(stage=stage, value=1)
    assert funnel() == expected


@pytest.mark.parametrize(
    ("stage", "expected"),
    [
        ("New", [1, 0, 0, 0, 0]),
        ("Qualified", [1, 1, 0, 0, 0]),
        ("Proposal", [1, 1, 1, 0, 0]),
        ("Negotiation", [1, 1, 1, 1, 0]),
    ],
)
def test_lost_from_each_stage(make, client, funnel, stage, expected):
    deal = make.deal(stage=stage, value=1)
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Lost"})
    assert funnel() == expected


def test_lost_after_being_won(make, client, funnel):
    deal = make.deal(stage="Won", value=1)
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Lost"})
    assert funnel() == [1, 1, 1, 1, 0]


def test_added_as_lost(make, funnel):
    make.deal(stage="Lost", value=1)
    assert funnel() == [1, 0, 0, 0, 0]


def test_the_same_12_months_as_the_charts(make, funnel):
    make.deal(stage="Won", value=1, close_date="2026-04-01")
    make.deal(stage="Lost", value=10, close_date="2026-04-01")
    make.deal(stage="Won", value=100, close_date="2026-03-31")
    make.deal(stage="Lost", value=1000, close_date="2026-03-31")
    make.deal(value=10_000, close_date=day(-900))
    assert funnel() == [10_011, 1, 1, 1, 1]


def test_the_stages_are_named(get):
    assert [step["stage"] for step in get("dashboard")["funnel"]] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
    ]
