"""What each request contains and the checks on each field, and the errors the app replies with."""

import re
from collections.abc import Callable
from datetime import UTC, date, datetime
from typing import Annotated, Any
from urllib.parse import urlsplit

from pydantic import BaseModel, BeforeValidator, ConfigDict
from pydantic_core import PydanticCustomError

from app import rules

STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]
MOST_DOLLARS = 1_000_000_000


# Errors


class Problem(Exception):
    """An error the person can do something about. Every error reply has these parts."""

    def __init__(
        self,
        status: int,
        message: str,
        fields: dict[str, str] | None = None,
        deals: list[dict] | None = None,
    ):
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}
        self.deals = deals or []


def wrong_field(field: str, message: str) -> Problem:
    return Problem(422, message, fields={field: message})


def not_found(kind: str) -> Problem:
    return Problem(404, f"This {kind} doesn't exist. It may have been deleted.")


# Checks. Each one gives its own message, so that it can be shown beside the field as it is.


def required_text(message: str, longest: int = 200) -> BeforeValidator:
    def check(value: Any) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError(message)
        if len(value.strip()) > longest:
            raise ValueError(f"Keep this under {longest:,} characters.")
        return value.strip()

    return BeforeValidator(check)


def optional_text(
    also: Callable[[str], str] | None = None, longest: int = 200
) -> BeforeValidator:
    def check(value: Any) -> str | None:
        if value is None or (isinstance(value, str) and not value.strip()):
            return None
        if not isinstance(value, str):
            raise PydanticCustomError("not_text", "Enter some text.")
        if len(value.strip()) > longest:
            raise ValueError(f"Keep this under {longest:,} characters.")
        return also(value.strip()) if also else value.strip()

    return BeforeValidator(check)


def web_address(text: str) -> str:
    address = text if "://" in text else f"https://{text}"
    try:
        parts = urlsplit(address)
        _ = parts.port  # raises an error if it isn't a number
        good = (
            parts.scheme in ("http", "https")
            and "@" not in parts.netloc
            and not re.search(r"\s", address)
            and re.fullmatch(r"[\w-]+(\.[\w-]+)+", parts.hostname or "")
        )
    except ValueError:
        good = False
    if not good:
        raise ValueError("Enter a web address, such as example.com.")
    return address


def email_address(text: str) -> str:
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", text):
        raise ValueError("Enter an email address, such as name@example.com.")
    return text


def whole_number(lowest: int, highest: int, message: str) -> BeforeValidator:
    def check(value: Any) -> int:
        if (
            isinstance(value, bool)
            or not isinstance(value, int)
            or not lowest <= value <= highest
        ):
            raise ValueError(message)
        return value

    return BeforeValidator(check)


def one_of(choices: list[str], message: str) -> BeforeValidator:
    def check(value: Any) -> str:
        if value not in choices:
            raise ValueError(message)
        return value

    return BeforeValidator(check)


def plain_date(value: Any) -> date:
    try:
        day = date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValueError("Enter a date.") from None
    if not 2000 <= day.year <= 2100:
        raise ValueError("Check the year.")
    return day


def past_time(value: Any) -> datetime:
    """Accepts a time with its time zone, and returns it in UTC without one, which is how times are stored."""
    try:
        time = datetime.fromisoformat(value)
        if time.tzinfo is None:
            raise ValueError
    except (TypeError, ValueError):
        raise ValueError("Enter a date and time.") from None
    if not 2000 <= time.year <= 2100:
        raise ValueError("Check the year.")
    time = time.astimezone(UTC).replace(tzinfo=None, microsecond=0)
    if time > rules.now():
        raise ValueError("This can't be in the future.")
    return time


Name = Annotated[str, required_text("Enter a name.")]
Words = Annotated[str | None, optional_text()]
Notes = Annotated[str | None, optional_text(longest=10_000)]
Website = Annotated[str | None, optional_text(web_address)]
Email = Annotated[str | None, optional_text(email_address)]
Status = Annotated[str, one_of(STATUSES, "Choose a status.")]
Stage = Annotated[str, one_of(rules.STAGES, "Choose a stage.")]
Value = Annotated[
    int, whole_number(0, MOST_DOLLARS, "Enter whole dollars, from 0 to 1,000,000,000.")
]
Probability = Annotated[
    int, whole_number(0, 100, "Enter a whole number from 0 to 100.")
]
Day = Annotated[date, BeforeValidator(plain_date)]
OptionalDay = Annotated[
    date | None,
    BeforeValidator(lambda value: None if value in (None, "") else plain_date(value)),
]
PastTime = Annotated[datetime, BeforeValidator(past_time)]
ActivityType = Annotated[str, one_of(ACTIVITY_TYPES, "Choose a note, call or email.")]
Description = Annotated[str, required_text("Say what happened.", longest=10_000)]

MISSING = {
    "name": "Enter a name.",
    "status": "Choose a status.",
    "stage": "Choose a stage.",
    "value": "Enter a value.",
    "probability": "Enter a probability.",
    "close_date": "Enter a date.",
    "type": "Choose a note, call or email.",
    "description": "Say what happened.",
    "happened_at": "Enter a date and time.",
}


def message_for(error: dict) -> str:
    if error["type"] == "missing":
        return MISSING.get(str(error["loc"][-1]), "Fill this in.")
    if error["type"] == "extra_forbidden":
        return "This isn't something that can be set."
    return error["msg"].removeprefix("Value error, ")


# Requests. A PATCH has only the fields that changed, so in those every field may be left out. The defaults are never
# saved: routes use changes(), which has only what was sent.

# For a field that may be left out but can't be empty. Sending null for one is still refused, so its type doesn't allow None.
UNSENT: Any = None


class Fields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    def changes(self) -> dict:
        return self.model_dump(exclude_unset=True)


class OrganizationPatch(Fields):
    name: Name = UNSENT
    website: Website = None
    industry: Words = None
    notes: Notes = None


class OrganizationIn(OrganizationPatch):
    name: Name


class ContactPatch(Fields):
    name: Name = UNSENT
    email: Email = None
    phone: Words = None
    job_title: Words = None
    organization_id: int | None = None
    status: Status = UNSENT


class ContactIn(ContactPatch):
    name: Name
    status: Status


class DealPatch(Fields):
    """An organization or contact that's new is given by its name, in place of its ID."""

    name: Name = UNSENT
    organization_id: int | None = None
    new_organization_name: Name = UNSENT
    contact_id: int | None = None
    new_contact_name: Name = UNSENT
    stage: Stage = UNSENT
    value: Value = UNSENT
    probability: Probability = UNSENT
    close_date: Day = UNSENT


class DealIn(DealPatch):
    name: Name
    stage: Stage
    value: Value
    close_date: Day


class Move(Fields):
    """after_id is the card directly above, or empty for the top."""

    stage: Stage
    after_id: int | None = None


class ActivityPatch(Fields):
    type: ActivityType = UNSENT
    description: Description = UNSENT
    happened_at: PastTime = UNSENT
    follow_up_on: OptionalDay = None
    follow_up_done: bool = UNSENT


class ActivityIn(ActivityPatch):
    contact_id: int | None = None
    deal_id: int | None = None
    type: ActivityType
    description: Description
    happened_at: PastTime
