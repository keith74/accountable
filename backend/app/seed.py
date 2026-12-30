"""The sample data, and the command that resets the database to it or empties it.

The records are the same every time, with their dates counted from the day they're created. Companies and people are
invented: websites and emails use example.com, and phone numbers use the 555-01xx range.
"""

import argparse
import sys
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import Connection, delete, insert, update

from app import queries, rules
from app.db import (
    activities,
    contacts,
    database_path,
    deals,
    metadata,
    open_database,
    organizations,
)

# name, industry, notes
ORGANIZATIONS = [
    ("Harbor & Pine Furniture", "Retail", "Family business with two showrooms. Prefers site visits to calls."),
    ("Coastline Outfitters", "Retail", "Outdoor clothing. Opening a flagship store in the spring."),
    ("Fernway Garden Centers", "Retail", "Four garden centers. Busiest from March to June, so plan work for winter."),
    ("Marlow Street Books", "Retail", None),
    ("Meridian Hotels", "Hospitality", "Six hotels. Each one has its own budget, and head office signs off."),
    ("Tilia Coffee Roasters", "Hospitality", "Roastery and six cafes. Pays promptly."),
    ("Copperline Brewing", "Hospitality", "Brewery and taproom. Theo decides, his partner signs."),
    ("Saltgrass Kitchen", "Hospitality", None),
    ("Calder Dental Group", "Healthcare", "Three practices, with a fourth planned."),
    ("Alder Veterinary", "Healthcare", "Work has to be done on Sundays, when the clinic is closed."),
    ("Riverbend Physiotherapy", "Healthcare", None),
    ("Juniper Street School", "Education", "Decisions go to the board, which meets on the first Tuesday of the month."),
    ("Oakhurst Learning Center", "Education", None),
    ("Bluebell Nursery Schools", "Education", "Five nurseries. Everything needs safety certificates."),
    ("Redfern Logistics", "Transport", "Depot and 40 vans. Orders come through Marcus."),
    ("Brackwater Marine", "Transport", "Boatyard and chandlery. Everything outdoors has to stand up to salt water."),
    ("Pinnacle Couriers", "Transport", None),
    ("Northlight Solar", "Energy", "Exhibits at three trade shows a year."),
    ("Gable Heat Pumps", "Energy", None),
    ("Stonebridge Builders", "Construction", "Subcontracts fit-outs to us. 60 days to pay."),
    ("Larkfield Joinery", "Construction", None),
    ("Whitcombe Architects", "Construction", "Recommends us to its clients."),
    ("Hollis & Vane Accountants", "Professional services", None),
    ("Pemberton Law", "Professional services", "Asks for everything in writing."),
    ("Quillfeather Design", "Professional services", None),
]  # fmt: skip

# name, job title, organization, status. A won deal makes its main contact a customer, whatever is written here.
CONTACTS = [
    ("Maya Lindqvist", "Owner", "Harbor & Pine Furniture", "qualified"),
    ("Tom Ashby", "Showroom manager", "Harbor & Pine Furniture", "lead"),
    ("Dana Reyes", "Head of retail", "Coastline Outfitters", "qualified"),
    ("Kofi Mensah", "Visual merchandiser", "Coastline Outfitters", "lead"),
    ("Elena Petrova", "Finance director", "Coastline Outfitters", "customer"),
    ("Amara Cole", "Operations manager", "Fernway Garden Centers", "qualified"),
    ("Hugh Whitlock", "Buyer", "Fernway Garden Centers", "lead"),
    ("Rosalind Marsh", "Owner", "Marlow Street Books", "lead"),
    ("Luca Ferri", "Property director", "Meridian Hotels", "qualified"),
    ("Grace Okafor", "General manager", "Meridian Hotels", "customer"),
    ("Simon Hale", "Purchasing manager", "Meridian Hotels", "lead"),
    ("Jonas Weber", "Cafe manager", "Tilia Coffee Roasters", "qualified"),
    ("Freya Nyholm", "Founder", "Tilia Coffee Roasters", "customer"),
    ("Theo Grant", "Co-owner", "Copperline Brewing", "qualified"),
    ("Bea Castellano", "Taproom manager", "Copperline Brewing", "lead"),
    ("Idris Rahman", "Head chef", "Saltgrass Kitchen", "lead"),
    ("Paula Winters", "Owner", "Saltgrass Kitchen", "qualified"),
    ("Owen Calder", "Practice owner", "Calder Dental Group", "qualified"),
    ("Nadia Haddad", "Practice manager", "Calder Dental Group", "lead"),
    ("Sofia Marchetti", "Clinic manager", "Alder Veterinary", "qualified"),
    ("Ben Alder", "Partner", "Alder Veterinary", "customer"),
    ("Caitlin Moore", "Lead physiotherapist", "Riverbend Physiotherapy", "lead"),
    ("Helen Osei", "Business manager", "Juniper Street School", "qualified"),
    ("Martin Frost", "Head teacher", "Juniper Street School", "lead"),
    ("Yusuf Demir", "Director", "Oakhurst Learning Center", "qualified"),
    ("Clare Donnelly", "Office manager", "Oakhurst Learning Center", "lead"),
    ("Imogen Blythe", "Regional manager", "Bluebell Nursery Schools", "qualified"),
    ("Marcus Bell", "Depot manager", "Redfern Logistics", "qualified"),
    ("Joanna Kowalska", "Finance manager", "Redfern Logistics", "customer"),
    ("Ines Duarte", "Yard manager", "Brackwater Marine", "qualified"),
    ("Callum Reid", "Chandlery manager", "Brackwater Marine", "lead"),
    ("Vikram Shah", "Operations director", "Pinnacle Couriers", "lead"),
    ("Priya Raman", "Marketing manager", "Northlight Solar", "qualified"),
    ("Daniel Eriksen", "Chief executive", "Northlight Solar", "customer"),
    ("Lucy Hargreaves", "Sales manager", "Gable Heat Pumps", "qualified"),
    ("Pete Gable", "Owner", "Gable Heat Pumps", "lead"),
    ("Ruth Adeyemi", "Project manager", "Stonebridge Builders", "qualified"),
    ("Gareth Pike", "Site manager", "Stonebridge Builders", "customer"),
    ("Wendy Lark", "Owner", "Larkfield Joinery", "lead"),
    ("Anton Whitcombe", "Partner", "Whitcombe Architects", "customer"),
    ("Mei Tanaka", "Architect", "Whitcombe Architects", "qualified"),
    ("Oliver Vane", "Partner", "Hollis & Vane Accountants", "lead"),
    ("Shreya Nair", "Office manager", "Hollis & Vane Accountants", "qualified"),
    ("Edmund Pemberton", "Managing partner", "Pemberton Law", "qualified"),
    ("Tessa Lowe", "Practice manager", "Pemberton Law", "lead"),
    ("Rafael Ortiz", "Creative director", "Quillfeather Design", "customer"),
    ("Hannah Birch", "Studio manager", "Quillfeather Design", "lead"),
    ("Leon Fischer", "Warehouse manager", "Harbor & Pine Furniture", "customer"),
    ("Zara Malik", "Events manager", "Meridian Hotels", "lead"),
    ("Connor Walsh", "Fleet supervisor", "Redfern Logistics", "lead"),
    ("Abigail Stone", "Volunteer coordinator", "Juniper Street School", "lead"),
    ("Noah Lindgren", "Installation manager", "Northlight Solar", "lead"),
    ("Esther Boateng", "Interior designer", None, "lead"),
    ("Jack Tolliver", "Market stall owner", None, "lead"),
    ("Molly Pritchard", "Yoga studio owner", None, "qualified"),
    ("Samir Aziz", "Restaurant owner", None, "lead"),
    ("Lena Vogt", "Event planner", None, "lead"),
    ("Patrick Doyle", "Property developer", None, "qualified"),
    ("Chloe Bennett", "Florist", None, "lead"),
    ("Isaac Thorne", "Gallery owner", None, "lead"),
]  # fmt: skip

# name, main contact, value, the stage it started at, its stage now, days until it's expected to close,
# probability if set by hand, days since it reached its stage
OPEN_DEALS = [
    ("Window displays", "Maya Lindqvist", 18500, "New", "New", 46, None, 14),
    ("Seasonal shop signs", "Amara Cole", 9200, "New", "New", 60, None, 13),
    ("Yard gate signs", "Ines Duarte", 7800, "New", "New", -10, None, 33),
    ("Reading nook", "Rosalind Marsh", 12400, "New", "New", 74, None, 6),
    ("Reception refit", "Owen Calder", 34000, "New", "Qualified", 25, None, 20),
    ("Trade show stand", "Priya Raman", 27500, "New", "Qualified", 39, None, 29),
    ("Menu boards, 6 cafes", "Jonas Weber", 14200, "New", "Qualified", 18, 40, 24),
    ("Dock wayfinding", "Ines Duarte", 21000, "New", "Qualified", -6, None, 12),
    ("Classroom partitions", "Helen Osei", 19800, "Qualified", "Qualified", 53, None, 30),
    ("Showroom lighting", "Maya Lindqvist", 46000, "New", "Proposal", 23, None, 19),
    ("Van lettering", "Marcus Bell", 16400, "Qualified", "Proposal", 11, None, 5),
    ("Clinic signs", "Sofia Marchetti", 22600, "New", "Proposal", -14, 60, 23),
    ("Lobby display wall", "Luca Ferri", 58000, "Qualified", "Proposal", 44, 40, 22),
    ("Garden shop counters", "Amara Cole", 31500, "Qualified", "Proposal", 32, None, 8),
    ("Flagship store fit-out", "Dana Reyes", 84000, "New", "Negotiation", 16, None, 12),
    ("Taproom refit", "Theo Grant", 52000, "Qualified", "Negotiation", -5, None, 15),
    ("Office partitions", "Marcus Bell", 38500, "Qualified", "Negotiation", 9, 80, 0),
]  # fmt: skip

# name, main contact, value, the stage it started at, months ago, day of that month
WON_DEALS = [
    ("Spa reception", "Grace Okafor", 57500, "Qualified", 0, 17),
    ("Pop-up shop", "Dana Reyes", 23700, "Proposal", 0, 8),
    ("Showroom refit", "Daniel Eriksen", 62000, "Qualified", 1, 19),
    ("Waiting room", "Ben Alder", 14600, "Proposal", 1, 12),
    ("Bottle shop signs", "Theo Grant", 8800, "New", 1, 4),
    ("Depot canteen", "Joanna Kowalska", 44500, "Qualified", 2, 21),
    ("Roastery signs", "Freya Nyholm", 15900, "Proposal", 2, 7),
    ("Library shelving", "Helen Osei", 36000, "Proposal", 3, 16),
    ("Farm shop counter", "Amara Cole", 21400, "New", 3, 3),
    ("Chandlery fit-out", "Callum Reid", 39700, "Proposal", 4, 20),
    ("Site office signs", "Gareth Pike", 28400, "New", 5, 9),
    ("Breakfast room", "Grace Okafor", 48500, "Proposal", 6, 18),
    ("Staff room", "Ben Alder", 23500, "New", 7, 14),
    ("Beer garden bar", "Theo Grant", 28900, "Proposal", 7, 6),
    ("Changing rooms", "Elena Petrova", 41000, "Proposal", 8, 15),
    ("Studio meeting table", "Rafael Ortiz", 37300, "New", 9, 24),
    ("Workshop benches", "Leon Fischer", 31200, "New", 10, 12),
    ("Model display cases", "Anton Whitcombe", 22000, "Proposal", 11, 15),
    ("Reading corner", "Helen Osei", 9600, "New", 11, 23),
]  # fmt: skip

# name, main contact, value, the stage it started at, the stage it was lost from, days ago
LOST_DEALS = [
    ("Rooftop bar", "Luca Ferri", 47000, "Proposal", "Negotiation", 17),
    ("Roof signs", "Priya Raman", 11200, "Qualified", "Qualified", 33),
    ("Second clinic", "Owen Calder", 29500, "Qualified", "Proposal", 74),
    ("Sports hall", "Yusuf Demir", 33000, "Proposal", "Proposal", 139),
    ("Loading bay signs", "Marcus Bell", 8400, "New", "New", 207),
    ("Boat show stand", "Ines Duarte", 18900, "New", "Qualified", 250),
    ("Client lounge", "Edmund Pemberton", 26500, "Negotiation", "Negotiation", 180),
    ("Nursery play panels", "Imogen Blythe", 15200, "Qualified", "Proposal", 112),
    ("Front office refit", "Shreya Nair", 24300, "Proposal", "Proposal", 296),
]  # fmt: skip

# type, contact or deal, days ago it happened, what was said and what's next, days until the follow-up
FOLLOW_UPS = [
    ("email", "Sofia Marchetti", 16, "Sent new drawings. Check they approve", -9),
    ("call", "Taproom refit", 13, "Theo wants a later start. Agree the new date", -6),
    ("email", "Dock wayfinding", 11, "Quote for dock signs went out. Ask for a decision", -4),
    ("call", "Helen Osei", 9, "Asked for two references. Send them", -3),
    ("call", "Yard gate signs", 4, "Left a voicemail about the gate signs. Try again", -1),
    ("call", "Flagship store fit-out", 0, "Contract is with their lawyer. Call to see where it is", 0),
    ("note", "Van lettering", 5, "Two vans are long wheelbase. Confirm van sizes before the final quote", 0),
    ("note", "Showroom lighting", 7, "Lighting samples are on their way. Book a visit", 1),
    ("call", "Office partitions", 0, "They want to start next month. Send the final price for the partitions", 2),
    ("email", "Menu boards, 6 cafes", 1, "Sent menu board proofs. Check they got them", 4),
    ("call", "Trade show stand", 8, "Waiting for the floor plan. Call about the stand size", 7),
    ("note", "Reception refit", 6, "Plans don't show the desk. Measure the reception area", 8),
    ("call", "Classroom partitions", 12, "They want the work done before Easter. Ask if the board has met", 9),
    ("note", "Lobby display wall", 10, "Their architect has questions. Walk the lobby with the architect", 10),
    ("email", "Garden shop counters", 3, "Amara likes the oak. Share counter finishes", 13),
]  # fmt: skip

# The same, for things already dealt with. A follow-up here is done.
HISTORY = [
    ("email", "Window displays", 9, "Sent photos of past window displays", None),
    ("call", "Window displays", 15, "Maya wants new windows for the summer range. Send photos of past work", -9),
    ("note", "Seasonal shop signs", 13, "Four shops, two signs each", None),
    ("call", "Reading nook", 6, "Rosalind asked for a rough price for a reading nook", None),
    ("email", "Reception refit", 21, "Sent the first sketch. Owen likes the curved desk", None),
    ("call", "Trade show stand", 30, "Show is in the spring. They want a stand they can reuse", None),
    ("note", "Menu boards, 6 cafes", 24, "Boards need to be easy to change by hand", None),
    ("email", "Showroom lighting", 19, "Sent the proposal with two options", None),
    ("call", "Showroom lighting", 27, "Maya prefers warm light. Send two options", -19),
    ("email", "Lobby display wall", 22, "Sent the proposal. Luca is sharing it with head office", None),
    ("call", "Garden shop counters", 18, "Counters for three shops, not four", None),
    ("email", "Clinic signs", 23, "Sent the quote, with fitting on a Sunday", None),
    ("email", "Flagship store fit-out", 12, "Sent the contract", None),
    ("note", "Flagship store fit-out", 20, "They agreed the price if we finish before the spring launch", None),
    ("call", "Flagship store fit-out", 41, "Dana asked for a full fit-out, with fitting rooms", None),
    ("note", "Taproom refit", 26, "The bar has to stay open during the work", None),
    ("email", "Office partitions", 14, "Sent the glass samples", None),
    ("call", "Elena Petrova", 35, "Talked through payment terms for the flagship store", None),
    ("note", "Kofi Mensah", 28, "Met at the retail fair. Interested in window displays", None),
    ("email", "Hugh Whitlock", 17, "Sent our price list", None),
    ("call", "Simon Hale", 44, "Simon is collecting quotes for next year's room signs", None),
    ("note", "Bea Castellano", 38, "Bea runs events in the taproom and needs a small stage", None),
    ("call", "Idris Rahman", 11, "Planning a second restaurant. Ask again once the lease is signed", None),
    ("email", "Paula Winters", 25, "Sent examples of our restaurant work", None),
    ("call", "Nadia Haddad", 29, "Nadia can show us round the new practice", None),
    ("note", "Caitlin Moore", 47, "Moving to a bigger clinic next year", None),
    ("email", "Clare Donnelly", 52, "Sent a brochure", None),
    ("call", "Vikram Shah", 36, "Wants to compare our van lettering price with their current supplier", None),
    ("email", "Lucy Hargreaves", 31, "Sent ideas for their showroom", None),
    ("note", "Pete Gable", 58, "Met at the Northlight stand", None),
    ("call", "Ruth Adeyemi", 20, "Two fit-outs coming up in the summer", None),
    ("email", "Mei Tanaka", 34, "Mei asked for our timber samples. Posted them", None),
    ("note", "Oliver Vane", 63, "Found us through Pemberton Law", None),
    ("call", "Tessa Lowe", 40, "Asked about meeting room signs", None),
    ("email", "Hannah Birch", 49, "Sent our studio rates", None),
    ("call", "Esther Boateng", 10, "Esther has two clients who need shelving. Send our lead times", -7),
    ("note", "Jack Tolliver", 32, "Wants a folding market stall", None),
    ("email", "Molly Pritchard", 16, "Sent a quote for a front desk", None),
    ("call", "Samir Aziz", 24, "Opening in the autumn. Too early for a quote", None),
    ("note", "Lena Vogt", 55, "Plans about 20 events a year", None),
    ("call", "Patrick Doyle", 14, "Has three empty shops to fit out", None),
    ("email", "Chloe Bennett", 37, "Sent photos of flower stands we've made", None),
    ("note", "Isaac Thorne", 43, "Needs plinths for a sculpture show", None),
    ("email", "Spa reception", 45, "Sent the stone samples", None),
    ("call", "Depot canteen", 90, "Joanna wants hard-wearing tables", None),
    ("note", "Library shelving", 120, "Shelves have to be low enough for the youngest children", None),
    ("email", "Rooftop bar", 25, "Sent a lower price. They're comparing it with one other", None),
    ("call", "Rooftop bar", 17, "Went with a cheaper supplier", None),
    ("note", "Second clinic", 74, "They've put the second clinic on hold", None),
    ("call", "Client lounge", 180, "Edmund says the partners have dropped the idea", None),
]  # fmt: skip


def fill(connection: Connection) -> None:
    """Adds the sample data to an empty database."""
    today, now = rules.today(), rules.now()

    def at(day: date, minutes: int) -> datetime:
        """A time during a working day on this computer's clock, as UTC. It's never in the future."""
        local = datetime.combine(day, time(9)) + timedelta(minutes=minutes % 480)
        moment = local.astimezone(UTC).replace(tzinfo=None)
        # Early in the day, today's entries are spread over the minutes just before now
        return moment if moment <= now else now - timedelta(minutes=5 + minutes % 50)

    long_ago = at(today - timedelta(days=500), 0)

    organization_ids = {}
    for name, industry, notes in ORGANIZATIONS:
        organization_ids[name] = queries.add_row(
            connection,
            organizations,
            {
                "name": name,
                "industry": industry,
                "notes": notes,
                "website": f"https://{_slug(name)}.example.com",
                "created_at": long_ago,
            },
        )

    contact_ids, contact_organizations = {}, {}
    for number, (name, job_title, organization, status) in enumerate(CONTACTS):
        domain = f"{_slug(organization)}.example.com" if organization else "example.com"
        contact_ids[name] = queries.add_row(
            connection,
            contacts,
            {
                "name": name,
                "job_title": job_title,
                "email": f"{name.lower().replace(' ', '.')}@{domain}",
                "phone": f"({200 + number * 7}) 555-01{number:02}",
                "organization_id": organization_ids.get(organization),
                "status": status,
                "created_at": long_ago,
            },
        )
        contact_organizations[name] = organization_ids.get(organization)

    deal_ids = {}

    def add_deal(name, contact, value, path, dates, expected, probability=None) -> None:
        """Adds a deal at the first stage on its path, then takes it through the rest on the given dates."""
        rules.make_room_at_top(connection, path[0])
        id = queries.add_row(
            connection,
            deals,
            {
                "name": name,
                "organization_id": contact_organizations[contact],
                "contact_id": contact_ids[contact],
                "stage": path[0],
                "value": value,
                "probability": rules.USUAL_PROBABILITY[path[0]],
                "expected_close_date": expected,
                "position": 0,
                "created_at": at(dates[0], 0),
            },
        )
        deal_ids[name] = id
        for step, (stage, day) in enumerate(zip(path[1:], dates[1:], strict=True)):
            deal = queries.get_or_404(connection, deals, id, "deal")
            rules.change_stage(
                connection, deal, stage, day, at(day, id * 53 + step * 7)
            )
        if probability is not None:
            connection.execute(
                update(deals).where(deals.c.id == id).values(probability=probability)
            )

    # Each new deal goes to the top of its column, so adding them in reverse leaves them in the order written above
    for name, contact, value, days_ago, path in reversed(
        [
            (name, contact, value, days, [*_steps(start, last), "Lost"])
            for name, contact, value, start, last, days in LOST_DEALS
        ]
    ):
        lost_on = today - timedelta(days=days_ago)
        add_deal(
            name,
            contact,
            value,
            path,
            _dates_before(lost_on, path),
            lost_on + timedelta(days=12),
        )

    for name, contact, value, start, months_ago, day_of_month in reversed(WON_DEALS):
        won_on = _day_in_month(today, months_ago, day_of_month)
        path = [*_steps(start, "Negotiation"), "Won"]
        add_deal(
            name,
            contact,
            value,
            path,
            _dates_before(won_on, path),
            won_on + timedelta(days=5),
        )

    for (
        name,
        contact,
        value,
        start,
        stage,
        days,
        probability,
        days_at_stage,
    ) in reversed(OPEN_DEALS):
        path = _steps(start, stage)
        reached = today - timedelta(days=days_at_stage)
        add_deal(
            name,
            contact,
            value,
            path,
            _dates_before(reached, path),
            today + timedelta(days=days),
            probability,
        )

    for is_done, entries in [(True, HISTORY), (False, FOLLOW_UPS)]:
        for number, (kind, about, days_ago, description, follow_up_in) in enumerate(
            entries
        ):
            connection.execute(
                insert(activities).values(
                    type=kind,
                    contact_id=contact_ids.get(about),
                    deal_id=deal_ids.get(about),
                    description=description,
                    happened_at=at(today - timedelta(days=days_ago), number * 47),
                    follow_up_on=None
                    if follow_up_in is None
                    else today + timedelta(days=follow_up_in),
                    follow_up_done=is_done and follow_up_in is not None,
                )
            )


def _slug(name: str) -> str:
    return "".join(letter for letter in name.lower() if letter.isalnum())


def _steps(start: str, last: str) -> list[str]:
    return rules.OPEN_STAGES[
        rules.OPEN_STAGES.index(start) : rules.OPEN_STAGES.index(last) + 1
    ]


def _dates_before(last: date, path: list[str]) -> list[date]:
    """A date for each step on the path, 11 days apart and ending on the last one."""
    return [
        last - timedelta(days=11 * (len(path) - 1 - step)) for step in range(len(path))
    ]


def _day_in_month(today: date, months_ago: int, day: int) -> date:
    """A day in an earlier month, or in this one but no later than today."""
    months = today.year * 12 + today.month - 1 - months_ago
    found = date(months // 12, months % 12 + 1, day)
    return min(found, today)


# The command


def clear(connection: Connection) -> None:
    for table in reversed(metadata.sorted_tables):
        connection.execute(delete(table))


def main(arguments: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="npm run seed --", description="Resets the database to the sample data."
    )
    parser.add_argument(
        "--empty",
        action="store_true",
        help="leave the database empty, to start with your own data",
    )
    parser.add_argument("--yes", action="store_true", help=argparse.SUPPRESS)
    options = parser.parse_args(arguments)

    path = database_path()
    result = (
        "The app is now empty." if options.empty else "The app now has the sample data."
    )

    if not path.exists():
        # Nothing to lose, so nothing to ask
        open_database(
            path, (lambda connection: None) if options.empty else fill
        ).dispose()
        print(result)
        return 0

    engine = open_database(path, fill)
    try:
        if not options.yes:
            with engine.begin() as connection:
                counts = [
                    queries.plural(queries.count(connection, table), word)
                    for table, word in [
                        (organizations, "organization"),
                        (contacts, "contact"),
                        (deals, "deal"),
                    ]
                ]
                number = queries.count(connection, activities)
            print(f"This erases everything in {path}:")
            print(
                f"  {', '.join(counts)} and {number:,} {'activity' if number == 1 else 'activities'}."
            )
            print(
                "It leaves the app empty."
                if options.empty
                else "It puts the sample data in their place."
            )
            print("This can't be undone.")
            try:
                answer = input("Type yes to go ahead: ")
            except EOFError:
                print()
                answer = ""
            if answer.strip() != "yes":
                print("Nothing was changed.")
                return 1

        # All in one transaction, so that it's safe while the app is running
        with engine.begin() as connection:
            clear(connection)
            if not options.empty:
                fill(connection)
        print(result)
        return 0
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())
