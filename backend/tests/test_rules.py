import json
from datetime import timedelta

import pytest

from app import db, rules
from conftest import TODAY, day

EXAMPLES = json.loads((db.ROOT / "shared/expected-revenue.json").read_text())


def test_usual_probabilities():
    assert rules.USUAL_PROBABILITY == {
        "New": 10,
        "Qualified": 25,
        "Proposal": 50,
        "Negotiation": 75,
        "Won": 100,
        "Lost": 0,
    }


@pytest.mark.parametrize("example", EXAMPLES, ids=lambda example: example["name"])
def test_expected_revenue(example):
    assert rules.expected_revenue(example["deals"]) == example["expected"]


@pytest.mark.parametrize("stage", rules.STAGES)
def test_late_means_before_today_and_still_open(stage):
    yesterday = rules.days_late(stage, TODAY - timedelta(days=1), TODAY)
    assert yesterday == (1 if rules.is_open(stage) else 0)
    assert rules.days_late(stage, TODAY, TODAY) == 0
    assert rules.days_late(stage, TODAY + timedelta(days=1), TODAY) == 0


def test_deals_say_whether_they_are_late(make):
    assert (
        make.deal(close_date=day(-3))["late"],
        make.deal(close_date=day(-3))["days_late"],
    ) == (True, 3)
    assert make.deal(close_date=day(0))["late"] is False
    assert make.deal(stage="Won", close_date=day(-3))["late"] is False
