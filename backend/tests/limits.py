"""Fills a database to the sizes in R8: 500 organizations, 1,000 contacts, 500 deals and 5,000 activities.

As a command, it fills the database at the path it's given: python tests/limits.py <path>
"""

import sys
from datetime import timedelta
from pathlib import Path

from sqlalchemy import Connection, insert

from app import db, rules, seed


def fill(connection: Connection) -> None:
    today, now = rules.today(), rules.now()
    connection.execute(
        insert(db.organizations),
        [
            {
                "id": n,
                "name": f"Organization {n:03}",
                "website": f"https://org{n}.example.com",
                "industry": f"Industry {n % 9}",
            }
            for n in range(1, 501)
        ],
    )
    # Contacts n and n + 500 are both at organization n
    connection.execute(
        insert(db.contacts),
        [
            {
                "id": n,
                "name": f"Person {n:04}",
                "email": f"person{n}@example.com",
                "phone": f"555-01{n % 100:02}",
                "job_title": f"Job {n % 20}",
                "organization_id": (n - 1) % 500 + 1,
                "status": ["lead", "qualified", "customer"][n % 3],
            }
            for n in range(1, 1001)
        ],
    )
    # 400 open deals, 100 at each stage, and 100 closed ones over the past year
    rows = []
    for n in range(1, 501):
        stage = rules.OPEN_STAGES[n % 4] if n <= 400 else rules.CLOSED_STAGES[n % 2]
        closed_on = None if n <= 400 else today - timedelta(days=(n - 400) * 3)
        rows.append(
            {
                "id": n,
                "name": f"Deal {n:03}",
                "organization_id": n,
                "contact_id": n,
                "stage": stage,
                "value": n * 137,
                "probability": rules.USUAL_PROBABILITY[stage],
                "expected_close_date": closed_on
                or today + timedelta(days=n % 120 - 10),
                "closed_on": closed_on,
                "lost_from": "Proposal" if stage == "Lost" else None,
                "position": n,
            }
        )
    connection.execute(insert(db.deals), rows)
    connection.execute(
        insert(db.activities),
        [
            {
                "type": ["note", "call", "email"][n % 3],
                "contact_id": n % 1000 + 1 if n % 2 else None,
                "deal_id": None if n % 2 else n % 500 + 1,
                "description": f"Something that happened, number {n}. Then what to do next",
                "happened_at": now - timedelta(hours=n),
                "follow_up_on": today + timedelta(days=n % 60 - 5)
                if n % 25 == 0
                else None,
                "follow_up_done": False,
            }
            for n in range(5000)
        ],
    )


if __name__ == "__main__":
    engine = db.open_database(Path(sys.argv[1]), lambda connection: None)
    with engine.begin() as connection:
        seed.clear(connection)
        fill(connection)
    engine.dispose()
