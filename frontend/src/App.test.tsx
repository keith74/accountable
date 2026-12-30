import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { createQueryClient } from "./api/client";
import type { DashboardData } from "./api/queries";
import {
  answer,
  contact,
  deal,
  deletion,
  entry,
  meta,
  organization,
  refuse,
} from "./test/render";

const COASTLINE = organization(1, "Coastline Outfitters", {
  website: "https://coastline.example.com/",
  industry: "Retail",
  notes: "Prefers email",
  contact_count: 2,
  open_deal_count: 1,
  open_value: 12_500,
});
const DANA = contact(1, "Dana Reyes", [1, "Coastline Outfitters"], {
  status: "customer",
  email: "dana@example.com",
  phone: "555-0101",
  job_title: "Buyer",
});
const KOFI = contact(2, "Kofi Mensah", null);
const SHELVES = deal(1, {
  name: "Shelves",
  stage: "Proposal",
  value: 12_500,
  probability: 50,
  close_date: "2027-03-07",
  expected_close_date: "2027-03-07",
  late: true,
  days_late: 3,
});
const COUNTER = deal(2, {
  name: "Counter",
  stage: "Won",
  value: 8000,
  probability: 100,
  close_date: "2027-03-02",
  closed_on: "2027-03-02",
});
const SIGNS = deal(3, {
  name: "Signs",
  stage: "Lost",
  close_date: "2027-02-02",
  closed_on: "2027-02-02",
});

const DASHBOARD: DashboardData = {
  open_value: 12_500,
  expected: 6250,
  won_revenue: 8000,
  won_count: 1,
  stages: (["New", "Qualified", "Proposal", "Negotiation"] as const).map(
    (stage) =>
      stage === "Proposal"
        ? { stage, count: 1, value: 12_500, expected: 6250, late_count: 1 }
        : { stage, count: 0, value: 0, expected: 0, late_count: 0 },
  ),
  months: [
    { month: "2027-02-01", revenue: 0, count: 0 },
    { month: "2027-03-01", revenue: 8000, count: 1 },
  ],
  funnel: [
    { stage: "New", value: 20_500 },
    { stage: "Proposal", value: 20_500 },
    { stage: "Won", value: 8000 },
  ],
  follow_ups: [
    entry(1, { description: "Send drawings", follow_up_on: "2027-03-07" }),
    entry(2, {
      description: "Call back",
      follow_up_on: "2027-03-10",
      deal: { id: 1, name: "Shelves" },
    }),
    entry(3, { description: "Check in", follow_up_on: "2027-03-20" }),
  ],
  late_deals: [SHELVES],
  recent: [
    entry(4, {
      type: "stage",
      description: null,
      from_stage: "New",
      to_stage: "Proposal",
      deal: { id: 1, name: "Shelves" },
    }),
    entry(5, { description: "Left a message" }),
  ],
};
const NOTHING: DashboardData = {
  open_value: 0,
  expected: 0,
  won_revenue: 0,
  won_count: 0,
  stages: DASHBOARD.stages.map(({ stage }) => ({
    stage,
    count: 0,
    value: 0,
    expected: 0,
    late_count: 0,
  })),
  months: DASHBOARD.months.map(({ month }) => ({
    month,
    revenue: 0,
    count: 0,
  })),
  funnel: DASHBOARD.funnel.map(({ stage }) => ({ stage, value: 0 })),
  follow_ups: [],
  late_deals: [],
  recent: [],
};

const SAMPLE = {
  "GET /meta": meta,
  "GET /dashboard": DASHBOARD,
  "GET /organizations": [COASTLINE, organization(2, "Alder Veterinary")],
  "GET /organizations/1": {
    ...COASTLINE,
    contacts: [DANA],
    deals: [COUNTER, SIGNS, SHELVES],
  },
  "GET /contacts": [DANA, KOFI],
  "GET /contacts/1": { ...DANA, deals: [SHELVES], timeline: [entry(5)] },
  "GET /contacts/2": { ...KOFI, deals: [], timeline: [] },
  "GET /deals": [SHELVES, COUNTER, SIGNS],
  "GET /deals/1": { ...SHELVES, timeline: [] },
};
const EMPTY = {
  "GET /meta": meta,
  "GET /dashboard": NOTHING,
  "GET /organizations": [],
  "GET /contacts": [],
  "GET /deals": [],
};

/** Opens the whole app at an address. Its router reads the address once, so each time needs its own copy. */
async function open(
  address: string,
  replies: Record<string, unknown> = SAMPLE,
) {
  const sent = answer(replies);
  window.history.replaceState(null, "", address);
  vi.resetModules();
  const { App } = await import("./App");
  render(
    <QueryClientProvider client={createQueryClient()}>
      <App />
    </QueryClientProvider>,
  );
  return sent;
}
const region = (name: string) => screen.findByRole("region", { name });
const click = async (role: string, name: string | RegExp) =>
  userEvent.click(await screen.findByRole(role, { name }));
const title = (name: string) =>
  screen.findByRole("heading", { level: 1, name });
const rows = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0]!.textContent);

beforeEach(() => {
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
});

test("the menu opens each section, and marks the one that's open", async () => {
  await open("/");
  for (const name of ["Organizations", "Contacts", "Deals", "Pipeline"]) {
    await click("link", name);
    await title(name);
    expect(document.title).toBe(`${name} | Accountable`);
    expect(screen.getByRole("link", { name })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test("an address with nothing at it says so", async () => {
  await open("/invoices");
  await title("There's nothing at this address");
});

test("a record's address that isn't a number says so", async () => {
  await open("/deals/abc");
  await title("There's nothing at this address");
});

test("a record that's gone says so", async () => {
  await open("/deals/9", {
    ...SAMPLE,
    "GET /deals/9": () => refuse(404, "This deal doesn't exist."),
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("It isn't here");
});

test("the dashboard shows the figures, what's overdue and what's late", async () => {
  await open("/");
  const pipeline = await region("Open pipeline");
  expect(pipeline).toHaveTextContent("$12,500");
  expect(pipeline).toHaveTextContent("$6,250");
  expect(
    within(pipeline).getByRole("link", {
      name: "Proposal: $12,500 from 1 deal",
    }),
  ).toHaveTextContent("$13K");
  expect(await region("Follow-ups")).toHaveTextContent("1 overdue");
  expect(await region("Overdue")).toHaveTextContent("Send drawings");
  expect(await region("Due today")).toHaveTextContent("Call back");
  expect(await region("Upcoming")).toHaveTextContent("Check in");
  expect(await region("Late deals")).toHaveTextContent("3 days late");
  const recent = await region("Recent activity");
  expect(recent).toHaveTextContent("Moved from New to Proposal");
  expect(recent).toHaveTextContent("Left a message");
  expect(
    screen.getByRole("img", {
      name: "Won: $8,000, 39% of the value that came in",
    }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("row", { name: "March 2027 $8,000 1 deal" }),
  ).toBeInTheDocument();
});

test("a follow-up can be marked done, and says so if that fails", async () => {
  const sent = await open("/", {
    ...SAMPLE,
    "PATCH /activities/1": () => refuse(500, "That didn't save. Try again."),
  });
  await click("button", "Mark done: Send drawings");
  expect(sent).toEqual([
    { request: "PATCH /activities/1", body: { follow_up_done: true } },
  ]);
  expect(
    await screen.findByText("That didn't save. Try again."),
  ).toBeInTheDocument();
});

test("an empty dashboard starts with adding a deal", async () => {
  await open("/", EMPTY);
  await region("Start here");
  expect(await region("Follow-ups")).toHaveTextContent("Nothing overdue");
  expect(await region("Late deals")).toHaveTextContent("No late deals");
  expect(await region("Won by month")).toHaveTextContent("Nothing won");
  expect(await region("Sales funnel")).toHaveTextContent("Nothing here yet");
  await click("button", "Add deal");
  await screen.findByRole("dialog", { name: "Add deal" });
});

test.each([
  ["organizations", "organization", "No organizations yet"],
  ["contacts", "contact", "No contacts yet"],
  ["deals", "deal", "No deals yet"],
  ["pipeline", "deal", "Nothing in the pipeline yet"],
])("with nothing in %s, it says what goes there", async (path, noun, words) => {
  await open(`/${path}`, EMPTY);
  expect(await screen.findByText(words)).toBeVisible();
  await click("button", `Add ${noun}`);
  await screen.findByRole("dialog", { name: `Add ${noun}` });
  await userEvent.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

test.each([
  ["/", "GET /dashboard"],
  ["/pipeline", "GET /deals"],
])("%s can try again after it didn't load", async (address, request) => {
  let works = false;
  await open(address, {
    ...SAMPLE,
    [request]: () =>
      works ? SAMPLE[request as keyof typeof SAMPLE] : refuse(500, "No."),
  });
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This didn't load",
  );
  works = true;
  await click("button", "Retry");
  expect(await screen.findAllByText("Shelves")).not.toHaveLength(0);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the organizations table shows each one's website, contacts and open value", async () => {
  await open("/organizations");
  const row = await screen.findByRole("row", { name: /Coastline/ });
  expect(row).toHaveTextContent("Retail");
  expect(row).toHaveTextContent("$12,500");
  expect(
    within(row).getByRole("link", { name: "coastline.example.com" }),
  ).toHaveAttribute("href", "https://coastline.example.com/");
});

test("contacts can be narrowed down by status", async () => {
  await open("/contacts");
  await screen.findByRole("row", { name: /Dana/ });
  expect(rows()).toEqual(["Dana Reyes", "Kofi Mensah"]);
  await click("button", /^Lead/);
  expect(rows()).toEqual(["Kofi Mensah"]);
  await click("button", /^All/);
  expect(rows()).toHaveLength(2);
});

test("the deals table starts with the earliest close date, and marks what's late", async () => {
  await open("/deals");
  expect(await screen.findByRole("row", { name: /Shelves/ })).toHaveTextContent(
    "Late",
  );
  expect(rows()).toEqual(["Signs", "Counter", "Shelves"]);
});

test.each([
  ["organizations", "Coastline Outfitters", "organization"],
  ["contacts", "Dana Reyes", "contact"],
  ["deals", "Shelves", "deal"],
])("a row in %s can be edited and deleted", async (path, name, noun) => {
  const sent = await open(`/${path}`, {
    ...SAMPLE,
    [`GET /${path}/1/deletion`]: deletion,
    [`DELETE /${path}/1`]: () => new Response(null, { status: 204 }),
  });
  await click("button", `Edit ${name}`);
  await screen.findByRole("dialog", { name: `Edit ${noun}` });
  expect(screen.getByLabelText("Name")).toHaveValue(name);
  await click("button", "Cancel");
  await click("button", `Delete ${name}`);
  await screen.findByText(/This can't be undone/);
  await click("button", "Delete");
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  expect(sent).toEqual([{ request: `DELETE /${path}/1`, body: undefined }]);
});

test("an organization's page lists its deals, open ones first, and its contacts", async () => {
  await open("/organizations/1");
  await title("Coastline Outfitters");
  expect(screen.getByText("Prefers email")).toBeVisible();
  const deals = within(await region("Deals")).getAllByRole("listitem");
  expect(deals.map((item) => item.textContent)).toEqual([
    expect.stringContaining("Shelves"),
    expect.stringContaining("Counter"),
    expect.stringContaining("Signs"),
  ]);
  expect(await region("Contacts")).toHaveTextContent("Dana ReyesBuyerCustomer");
  await click("button", "Add contact");
  await screen.findByRole("dialog", { name: "Add contact" });
  expect(screen.getByLabelText(/^Organization/)).toHaveTextContent("Coastline");
  await click("button", "Cancel");
  await click("button", "Add deal");
  await screen.findByRole("dialog", { name: "Add deal" });
});

test("a contact's page shows their details, deals and timeline", async () => {
  await open("/contacts/1");
  await title("Dana Reyes");
  expect(
    screen.getByRole("link", { name: "dana@example.com" }),
  ).toHaveAttribute("href", "mailto:dana@example.com");
  expect(await region("Deals")).toHaveTextContent("Shelves");
  expect(await region("Timeline")).toHaveTextContent("Entry 5");
});

test("a contact with nothing filled in says what isn't set", async () => {
  await open("/contacts/2");
  await title("Kofi Mensah");
  expect(within(await region("Details")).getAllByText("Not set")).toHaveLength(
    4,
  );
  expect(await region("Deals")).toHaveTextContent(
    "They aren't the main contact on any deal.",
  );
});

test("changing the stage on a deal's page saves it, and says who became a customer", async () => {
  const sent = await open("/deals/1", {
    ...SAMPLE,
    "PATCH /deals/1": {
      deal: SHELVES,
      new_customer: { id: 1, name: "Dana Reyes" },
    },
  });
  await title("Shelves");
  await userEvent.click(screen.getByLabelText("Stage"));
  await click("option", "Won");
  expect(
    await screen.findByText("Dana Reyes is now a customer."),
  ).toBeInTheDocument();
  expect(sent).toEqual([{ request: "PATCH /deals/1", body: { stage: "Won" } }]);
});

test("deleting a record from its page goes back to its list", async () => {
  await open("/deals/1", {
    ...SAMPLE,
    "GET /deals/1/deletion": { ...deletion, activities: 2 },
    "DELETE /deals/1": () => new Response(null, { status: 204 }),
  });
  await click("button", "Delete");
  await screen.findByText(/Its 2 activities will be deleted too/);
  await click("button", "Delete");
  await title("Deals");
  expect(window.location.pathname).toBe("/deals");
});
