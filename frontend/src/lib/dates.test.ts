import { afterEach, describe, expect, test } from "vitest";
import {
  daysFrom,
  followUpState,
  formatDay,
  formatDue,
  formatMonth,
  formatMonthAndYear,
  formatTime,
  toTimeField,
} from "./dates";

const home = process.env.TZ;
afterEach(() => {
  process.env.TZ = home;
});

test("dates in full", () => {
  expect(formatDay("2027-03-14")).toBe("Mar 14, 2027");
  expect(formatMonth("2027-01-01")).toBe("Jan");
  expect(formatMonthAndYear("2027-01-01")).toBe("January 2027");
});

test("near dates", () => {
  const today = "2027-03-01";
  expect(
    ["2027-03-01", "2027-03-02", "2027-02-28", "2027-02-26", "2027-03-03"].map(
      (day) => formatDue(day, today),
    ),
  ).toEqual(["Today", "Tomorrow", "1 day late", "3 days late", "Mar 3, 2027"]);
});

test("a follow-up is overdue only after its day", () => {
  const today = "2027-03-01";
  expect(followUpState("2027-02-28", false, today)).toBe("overdue");
  expect(followUpState("2027-03-01", false, today)).toBe("today");
  expect(followUpState("2027-03-02", false, today)).toBe("upcoming");
  expect(followUpState("2027-02-28", true, today)).toBe("done");
});

describe.each([
  "Pacific/Kiritimati",
  "Asia/Tokyo",
  "UTC",
  "America/New_York",
  "Pacific/Pago_Pago",
])("in %s", (zone) => {
  test("a plain date stays on its day", () => {
    process.env.TZ = zone;
    expect(formatDay("2027-03-14")).toBe("Mar 14, 2027");
    expect(formatDay("2027-01-01")).toBe("Jan 1, 2027");
    // The clocks change in between in New York
    expect(daysFrom("2027-03-15", "2027-03-13")).toBe(2);
  });
});

test("times are shown in this computer's time zone", () => {
  process.env.TZ = "America/New_York";
  expect(formatTime("2027-03-01T02:30:00Z", "2027-02-28")).toBe(
    "Today, 9:30 PM",
  );
  expect(formatTime("2027-02-27T17:00:00Z", "2027-02-28")).toBe(
    "Yesterday, 12:00 PM",
  );
  expect(formatTime("2027-01-05T17:05:00Z", "2027-02-28")).toBe(
    "Jan 5, 2027, 12:05 PM",
  );
  expect(toTimeField(new Date("2027-03-01T02:30:00Z"))).toBe(
    "2027-02-28T21:30",
  );
});
