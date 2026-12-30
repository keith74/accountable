"""The dashboard's figures and the funnel."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import select

from app import queries, rules
from app.db import Transaction, activities, deals

router = APIRouter()


def twelve_months(today: date) -> list[date]:
    """The first day of this month and of the 11 before it, oldest first."""
    start = queries.first_month(today)
    return [
        date(
            start.year + (start.month - 1 + i) // 12, (start.month - 1 + i) % 12 + 1, 1
        )
        for i in range(12)
    ]


def funnel(all_deals: list[dict], today: date) -> list[dict]:
    """The value that reached each stage from New to Won, for open deals and those closed in the 12 months shown."""
    path = [*rules.OPEN_STAGES, "Won"]
    reached = dict.fromkeys(path, 0)
    for deal in all_deals:
        if (
            deal["closed_on"]
            and not queries.first_month(today) <= deal["closed_on"] <= today
        ):
            continue
        furthest = deal["lost_from"] if deal["stage"] == "Lost" else deal["stage"]
        for stage in path[: path.index(furthest) + 1]:
            reached[stage] += deal["value"]
    return [{"stage": stage, "value": value} for stage, value in reached.items()]


@router.get("/api/dashboard")
def dashboard(connection: Transaction):
    today = rules.today()
    all_deals = queries.list_deals(connection)
    lost_from = {
        row.id: row.lost_from
        for row in connection.execute(select(deals.c.id, deals.c.lost_from))
    }
    open_deals = [deal for deal in all_deals if rules.is_open(deal["stage"])]
    won = [deal for deal in all_deals if deal["stage"] == "Won"]

    stages = []
    for stage in rules.OPEN_STAGES:
        column = [deal for deal in open_deals if deal["stage"] == stage]
        stages.append(
            {
                "stage": stage,
                "count": len(column),
                "value": sum(deal["value"] for deal in column),
                "expected": rules.expected_revenue(column),
                "late_count": sum(deal["late"] for deal in column),
            }
        )

    months = []
    for month in twelve_months(today):
        in_month = [deal for deal in won if deal["closed_on"].replace(day=1) == month]
        months.append(
            {
                "month": month,
                "revenue": sum(deal["value"] for deal in in_month),
                "count": len(in_month),
            }
        )

    return {
        "open_value": sum(deal["value"] for deal in open_deals),
        "expected": rules.expected_revenue(open_deals),
        "won_revenue": months[-1]["revenue"],
        "won_count": months[-1]["count"],
        "stages": stages,
        "months": months,
        "funnel": funnel(
            [{**deal, "lost_from": lost_from[deal["id"]]} for deal in all_deals], today
        ),
        "follow_ups": queries.timeline(
            connection,
            activities.c.follow_up_on.is_not(None),
            activities.c.follow_up_done.is_(False),
            order_by=[activities.c.follow_up_on, activities.c.id],
        ),
        "late_deals": sorted(
            (deal for deal in open_deals if deal["late"]),
            key=lambda deal: -deal["days_late"],
        ),
        "recent": queries.timeline(connection, limit=10),
    }
