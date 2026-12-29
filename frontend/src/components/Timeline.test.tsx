import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import type { Entry } from "../api/queries";
import { answer, meta, render } from "../test/render";
import { Timeline } from "./Timeline";

const entry = (id: number, more: Partial<Entry> = {}): Entry => ({
  id,
  type: "call",
  description: `Entry ${id}`,
  happened_at: "2027-01-05T17:05:00Z",
  follow_up_on: null,
  follow_up_done: false,
  from_stage: null,
  to_stage: null,
  contact: { id: 1, name: "Dana Reyes", organization_name: null },
  deal: null,
  ...more,
});

async function show(entries: Entry[], more = {}) {
  const sent = answer({ "GET /meta": meta, "PATCH /activities/1": entry(1) });
  render(<Timeline entries={entries} about={{ contact_id: 1 }} {...more} />);
  if (entries.length) await screen.findAllByRole("listitem");
  return sent;
}

test("an entry shows its type, description, date and time", async () => {
  await show([entry(1, { type: "email", description: "Sent the drawings" })]);
  const item = screen.getByRole("listitem");
  expect(item).toHaveTextContent(/Email, Jan 5, 2027, \d+:05 [AP]M/);
  expect(item).toHaveTextContent("Sent the drawings");
  expect(within(item).queryByRole("button", { name: /Mark/ })).not.toBeInTheDocument();
});

test.each([
  ["2027-03-07", false, "Follow-up overdue, 3 days late", "Mark done"],
  ["2027-03-10", false, "Follow-up due today", "Mark done"],
  ["2027-03-11", false, "Follow-up due tomorrow", "Mark done"],
  ["2027-03-20", false, "Follow-up due Mar 20, 2027", "Mark done"],
  ["2027-03-07", true, "Follow-up done, was due Mar 7, 2027", "Mark not done"],
])("a follow-up on %s, done: %s", async (follow_up_on, follow_up_done, words, button) => {
  const sent = await show([entry(1, { follow_up_on, follow_up_done })]);
  expect(screen.getByText(words)).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: button }));
  expect(sent).toEqual([{ request: "PATCH /activities/1", body: { follow_up_done: !follow_up_done } }]);
});

test("a stage change says what moved, and can't be edited or deleted", async () => {
  await show([entry(1, { type: "stage", description: null, from_stage: "Proposal", to_stage: "Negotiation" })]);
  const item = screen.getByRole("listitem");
  expect(item).toHaveTextContent("Moved from Proposal to Negotiation");
  expect(within(item).queryByRole("button")).not.toBeInTheDocument();
});

test("notes, calls and emails can be edited and deleted", async () => {
  await show([entry(1, { type: "note" })]);
  expect(screen.getByRole("button", { name: "Edit note" })).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Delete note" }));
  expect(screen.getByRole("alertdialog", { name: "Delete this note?" })).toHaveTextContent("“Entry 1”");
});

test("a contact's timeline names the deal an entry belongs to", async () => {
  await show([entry(1, { deal: { id: 7, name: "Taproom refit" } }), entry(2)], { showDeals: true });
  const [onDeal, onContact] = screen.getAllByRole("listitem");
  expect(within(onDeal!).getByRole("link", { name: "Taproom refit" })).toHaveAttribute("href", "/deals/7");
  expect(within(onContact!).queryByRole("link")).not.toBeInTheDocument();
});

test("with nothing yet, it says what goes here", async () => {
  await show([]);
  expect(screen.getByText(/Nothing has happened yet/)).toBeVisible();
});
