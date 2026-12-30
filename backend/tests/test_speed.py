from statistics import median
from time import perf_counter

import pytest

from limits import fill


@pytest.fixture
def full(client):
    with client.app.state.engine.begin() as connection:
        fill(connection)
    return client


# Measuring coverage makes the app about 15 times slower, so it's off while these are timed
@pytest.mark.no_cover
@pytest.mark.parametrize("address", ["organizations", "contacts", "deals", "dashboard"])
def test_under_200_ms_at_full_size(full, address):
    times = []
    for _ in range(5):
        started = perf_counter()
        assert full.get(f"/api/{address}").status_code == 200
        times.append(perf_counter() - started)
    print(f"{address}: {median(times) * 1000:.0f} ms")
    assert median(times) < 0.2
