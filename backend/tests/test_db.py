import pytest
from fastapi.testclient import TestClient
from sqlalchemy import event, insert
from sqlalchemy.exc import IntegrityError

from app import db, seed
from app.main import app


def start():
    return TestClient(app, base_url="http://127.0.0.1")


def test_a_new_database_fills_itself(database):
    with start() as client:
        assert len(client.get("/api/deals").json()) == 45
    assert not database.with_name("test.db.new").exists()


def test_an_emptied_one_stays_empty(database):
    seed.main(["--empty", "--yes"])
    for _ in range(2):
        with start() as client:
            assert client.get("/api/deals").json() == []


def test_changes_survive_a_restart(database):
    with start() as client:
        client.patch("/api/deals/1", json={"name": "Renamed"})
        client.post("/api/deals/1/move", json={"stage": "Proposal", "after_id": 35})
        before = client.get("/api/deals").json()
    with start() as client:
        assert client.get("/api/deals").json() == before


def test_an_interrupted_first_start_is_repaired_by_the_next(database):
    def interrupted(connection):
        connection.execute(insert(db.organizations).values(name="Half done"))
        raise KeyboardInterrupt

    with pytest.raises(KeyboardInterrupt):
        db.open_database(database, interrupted)
    assert not database.exists()
    # As if the power had gone: a half-written file under the unfinished name
    database.with_name("test.db.new").write_bytes(b"half a database")
    with start() as client:
        assert len(client.get("/api/organizations").json()) == 25


def test_links_between_tables_are_checked(client):
    with pytest.raises(IntegrityError), client.app.state.engine.begin() as connection:
        connection.execute(
            insert(db.contacts).values(name="A", status="lead", organization_id=999)
        )


@pytest.mark.parametrize("links", [{}, {"contact_id": 1, "deal_id": 1}])
def test_an_activity_has_exactly_one_link(make, client, links):
    assert make.deal()["id"] == 1
    with (
        pytest.raises(IntegrityError, match="one_contact_or_deal"),
        client.app.state.engine.begin() as connection,
    ):
        connection.execute(
            insert(db.activities).values(
                type="note", happened_at=db.func.now(), **links
            )
        )


def test_a_reply_means_the_change_is_saved(client):
    """The change is saved before the reply is sent, so a save that fails can't look like one that worked."""

    def fail(connection):
        raise OSError("The disk is full")

    event.listen(client.app.state.engine, "commit", fail)
    replies = TestClient(
        app, base_url="http://127.0.0.1", raise_server_exceptions=False
    )
    assert replies.post("/api/organizations", json={"name": "Lost"}).status_code == 500
    event.remove(client.app.state.engine, "commit", fail)
    assert client.get("/api/organizations").json() == []


def test_the_default_place_does_not_depend_on_the_current_folder(monkeypatch, tmp_path):
    monkeypatch.delenv("ACCOUNTABLE_DB")
    monkeypatch.chdir(tmp_path)
    assert db.database_path() == db.ROOT / "data" / "accountable.db"
