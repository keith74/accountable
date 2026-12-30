"""Each test has its own temporary database and a fixed today: Wednesday, March 10, 2027."""

from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from app import db, rules
from app.main import app

TODAY = date(2027, 3, 10)
NOW = datetime(2027, 3, 10, 15, 30)


def day(offset: int) -> str:
    return (TODAY + timedelta(days=offset)).isoformat()


@pytest.fixture(autouse=True)
def clock(monkeypatch):
    """Fixes today. Call it to change the day."""

    def set_to(today: date, now: datetime | None = None):
        monkeypatch.setattr(rules, "today", lambda: today)
        monkeypatch.setattr(
            rules,
            "now",
            lambda: now or datetime(today.year, today.month, today.day, 15, 30),
        )

    set_to(TODAY, NOW)
    return set_to


@pytest.fixture(autouse=True)
def database(tmp_path, monkeypatch):
    """Always this test's own file, whatever was set outside, so that tests can't touch real data."""
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    return path


@pytest.fixture
def client(database):
    """The app with an empty database."""
    db.open_database(database, lambda connection: None).dispose()
    with TestClient(app, base_url="http://127.0.0.1") as client:
        yield client


@pytest.fixture
def make(client):
    return Make(client)


class Make:
    """Adds records through the API, and checks that it worked."""

    def __init__(self, client):
        self.client = client

    def _post(self, address, body):
        reply = self.client.post(address, json=body)
        assert reply.status_code == 201, reply.text
        return reply.json()

    def organization(self, name="Coastline Outfitters", **fields):
        return self._post("/api/organizations", {"name": name, **fields})

    def contact(self, name="Dana Reyes", status="lead", **fields):
        return self._post("/api/contacts", {"name": name, "status": status, **fields})

    def deal(self, name="Flagship store", *, at=None, **fields):
        """Adds a deal, with an organization and contact of its own unless it's given a contact to be `at`."""
        if at is None:
            at = self.contact(
                f"{name} contact",
                organization_id=self.organization(f"{name} organization")["id"],
            )
        body = {
            "name": name,
            "organization_id": at["organization_id"],
            "contact_id": at["id"],
            "stage": "New",
            "value": 1000,
            "probability": 10,
            "close_date": day(30)
            if fields.get("stage") not in ("Won", "Lost")
            else day(0),
            **fields,
        }
        return self._post("/api/deals", body)["deal"]

    def activity(self, **fields):
        return self._post(
            "/api/activities",
            {
                "type": "note",
                "description": "Said hello",
                "happened_at": "2027-03-10T10:00:00Z",
                **fields,
            },
        )


@pytest.fixture
def get(client):
    """Reads an address, and checks that it worked."""

    def read(address):
        reply = client.get(f"/api/{address}")
        assert reply.status_code == 200, reply.text
        return reply.json()

    return read


@pytest.fixture
def column(get):
    """The names in one of the pipeline's columns, from the top."""
    return lambda stage: [
        deal["name"] for deal in get("deals") if deal["stage"] == stage
    ]


def wrong_fields(reply) -> dict:
    assert reply.status_code == 422, reply.text
    return reply.json()["fields"]
