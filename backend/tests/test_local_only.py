"""Only this computer's own pages can use the app."""


def test_meta_lists_the_stages_in_order(client):
    reply = client.get("/api/meta")
    assert reply.status_code == 200
    assert [
        (s["name"], s["usual_probability"], s["open"]) for s in reply.json()["stages"]
    ] == [
        ("New", 10, True),
        ("Qualified", 25, True),
        ("Proposal", 50, True),
        ("Negotiation", 75, True),
        ("Won", 100, False),
        ("Lost", 0, False),
    ]


def test_this_computers_names_are_accepted(client):
    for host in ["localhost:5173", "127.0.0.1:5173"]:
        assert client.get("/api/meta", headers={"host": host}).status_code == 200


def test_other_host_names_are_refused(client):
    for host in ["example.com", "localhost.example.com", "192.168.1.20"]:
        assert client.get("/api/meta", headers={"host": host}).status_code == 400


def test_a_missing_address_has_the_usual_error_shape(client):
    reply = client.get("/api/nothing")
    assert reply.status_code == 404
    assert reply.json() == {
        "message": "There's nothing at this address.",
        "fields": {},
        "deals": [],
    }


def test_a_request_that_is_not_json_is_refused(client):
    """Another web page can send a form without asking first, but not JSON."""
    for content_type in ["text/plain", "application/x-www-form-urlencoded", None]:
        headers = {"content-type": content_type} if content_type else {}
        reply = client.post(
            "/api/organizations", content='{"name": "Sneaky"}', headers=headers
        )
        assert reply.status_code == 422
        assert reply.json()["message"] == "This request isn't one the app understands."
    assert client.get("/api/organizations").json() == []


def test_no_other_site_is_allowed_to_read_replies(client):
    reply = client.get("/api/meta", headers={"origin": "https://example.com"})
    assert "access-control-allow-origin" not in reply.headers
