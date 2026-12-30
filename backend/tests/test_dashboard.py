from datetime import date

from conftest import day


def test_open_figures(make, get):
    make.deal("A", value=1010, probability=5)
    make.deal("B", value=1010, probability=5, close_date=day(-2))
    make.deal("C", value=2000, probability=80, stage="Negotiation")
    make.deal("D", value=9999, stage="Lost")
    board = get("dashboard")
    assert (board["open_value"], board["expected"]) == (4020, 1701)
    assert board["stages"] == [
        {"stage": "New", "count": 2, "value": 2020, "expected": 101, "late_count": 1},
        {"stage": "Qualified", "count": 0, "value": 0, "expected": 0, "late_count": 0},
        {"stage": "Proposal", "count": 0, "value": 0, "expected": 0, "late_count": 0},
        {
            "stage": "Negotiation",
            "count": 1,
            "value": 2000,
            "expected": 1600,
            "late_count": 0,
        },
    ]


def test_months_and_their_edges(make, get):
    for close_date, value in [
        ("2027-03-10", 1),
        ("2027-03-01", 2),
        ("2027-02-28", 4),
        ("2026-04-01", 8),
        ("2026-03-31", 16),
    ]:
        make.deal(stage="Won", value=value, close_date=close_date)
    make.deal(stage="Lost", value=1000)
    board = get("dashboard")
    assert (board["won_revenue"], board["won_count"]) == (3, 2)
    assert [month["month"] for month in board["months"]] == [
        *[f"2026-{month:02}-01" for month in range(4, 13)],
        *[f"2027-{month:02}-01" for month in range(1, 4)],
    ]
    assert [(month["revenue"], month["count"]) for month in board["months"]] == [
        (8, 1),
        *[(0, 0)] * 9,
        (4, 1),
        (3, 2),
    ]


def test_a_corrected_close_date_moves_the_win(make, get, client):
    deal = make.deal(stage="Won", value=50)
    client.patch(f"/api/deals/{deal['id']}", json={"close_date": "2027-01-15"})
    board = get("dashboard")
    assert board["won_revenue"] == 0
    assert [month["month"] for month in board["months"] if month["revenue"] == 50] == [
        "2027-01-01"
    ]


def test_december_and_january(make, get, clock):
    make.deal(stage="Won", value=7, close_date="2027-01-31")
    clock(date(2027, 12, 31))
    months = get("dashboard")["months"]
    assert (months[0]["month"], months[0]["revenue"], months[-1]["month"]) == (
        "2027-01-01",
        7,
        "2027-12-01",
    )
    clock(date(2028, 1, 1))
    months = get("dashboard")["months"]
    assert (months[0]["month"], sum(month["revenue"] for month in months)) == (
        "2027-02-01",
        0,
    )


def test_follow_ups_earliest_first(make, get):
    contact = make.contact()
    for offset in [3, -1, 0, -8]:
        make.activity(
            contact_id=contact["id"], description=str(offset), follow_up_on=day(offset)
        )
    make.activity(
        contact_id=contact["id"],
        description="done",
        follow_up_on=day(-2),
        follow_up_done=True,
    )
    make.activity(contact_id=contact["id"], description="none")
    assert [entry["description"] for entry in get("dashboard")["follow_ups"]] == [
        "-8",
        "-1",
        "0",
        "3",
    ]


def test_late_deals_most_late_first(make, get):
    for offset in [-2, -30, 0, 5, -9]:
        make.deal(f"{offset}", close_date=day(offset))
    make.deal("closed", stage="Won", close_date=day(-50))
    assert [
        (deal["name"], deal["days_late"]) for deal in get("dashboard")["late_deals"]
    ] == [("-30", 30), ("-9", 9), ("-2", 2)]


def test_the_10_latest_entries(make, get, client):
    deal = make.deal()
    for minute in range(11):
        make.activity(
            deal_id=deal["id"],
            description=str(minute),
            happened_at=f"2027-03-10T10:{minute:02}:00Z",
        )
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Qualified"})
    recent = get("dashboard")["recent"]
    assert [entry["description"] for entry in recent] == [
        None,
        *[str(minute) for minute in range(10, 1, -1)],
    ]
    assert (
        recent[0]["type"],
        recent[0]["deal"]["name"],
        recent[0]["contact"]["name"],
    ) == (
        "stage",
        "Flagship store",
        "Flagship store contact",
    )


def test_no_data_at_all(get):
    board = get("dashboard")
    assert (
        board["open_value"],
        board["expected"],
        board["won_revenue"],
        board["won_count"],
    ) == (0, 0, 0, 0)
    assert (board["follow_ups"], board["late_deals"], board["recent"]) == ([], [], [])
    assert len(board["months"]) == 12
    assert [step["value"] for step in board["funnel"]] == [0] * 5
