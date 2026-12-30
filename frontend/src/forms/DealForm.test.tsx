import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import type { Deal } from "../api/queries";
import { answer, contact, deal, meta, render } from "../test/render";
import { DealForm } from "./DealForm";

const COASTLINE: [number, string] = [1, "Coastline Outfitters"];
const COPPERLINE: [number, string] = [2, "Copperline Brewing"];
const contacts = [
  contact(1, "Dana Reyes", COASTLINE),
  contact(2, "Kofi Mensah", COASTLINE),
  contact(3, "Theo Grant", COPPERLINE),
  contact(4, "Esther Boateng", null),
];
const onClose = vi.fn();
let sent: ReturnType<typeof answer>;

beforeEach(() => {
  onClose.mockReset();
  const saved = { deal: deal(9), new_customer: null };
  sent = answer({
    "GET /meta": meta,
    "GET /contacts": contacts,
    "GET /organizations": [
      { id: 1, name: "Coastline Outfitters" },
      { id: 2, name: "Copperline Brewing" },
    ],
    "POST /deals": saved,
    "PATCH /deals/9": saved,
  });
});

async function show(existing?: Partial<Deal>, more = {}) {
  render(
    <DealForm
      deal={existing && deal(9, existing)}
      onClose={onClose}
      {...more}
    />,
  );
  await screen.findByRole("dialog");
}
const control = (label: string | RegExp) => screen.getByLabelText(label);
const options = () =>
  screen.getAllByRole("option").map((option) => option.textContent);

async function pick(label: string, typed: string, option: string | RegExp) {
  await userEvent.click(control(label));
  await userEvent.type(await screen.findByPlaceholderText(/^Search/), typed);
  await userEvent.click(screen.getByRole("option", { name: option }));
}
async function setStage(name: string) {
  await userEvent.click(control("Stage"));
  await userEvent.click(await screen.findByRole("option", { name }));
}
const submit = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

test("the organization comes first, and only its contacts are listed", async () => {
  await show();
  expect(control("Main contact")).toBeDisabled();
  await pick("Organization", "coast", "Coastline Outfitters");
  await userEvent.click(control("Main contact"));
  expect(options()).toEqual(["Dana Reyes", "Kofi Mensah"]);
});

test("changing the organization clears the main contact", async () => {
  await show({});
  expect(control("Main contact")).toHaveTextContent("Dana Reyes");
  await pick("Organization", "coast", "Coastline Outfitters");
  expect(control("Main contact")).toHaveTextContent("Dana Reyes");
  await pick("Organization", "copper", "Copperline Brewing");
  expect(control("Main contact")).toHaveTextContent("Choose a contact");
});

test("a name that's somewhere else says where, and can still be added", async () => {
  await show();
  await pick("Organization", "copper", "Copperline Brewing");
  await userEvent.click(control("Main contact"));
  const search = await screen.findByPlaceholderText(/^Search/);
  await userEvent.type(search, "dana reyes");
  expect(
    screen.getByText(
      "Dana Reyes is at Coastline Outfitters. To choose them, change their organization first.",
    ),
  ).toBeVisible();
  await userEvent.clear(search);
  await userEvent.type(search, "Esther Boateng");
  expect(
    screen.getByText(
      "Esther Boateng has no organization. To choose them, set their organization first.",
    ),
  ).toBeVisible();
  await userEvent.click(
    screen.getByRole("option", { name: "Add “Esther Boateng”" }),
  );
  expect(control("Main contact")).toHaveTextContent("Esther BoatengNew");
});

test("a name that is listed can be added again, because two people can share one", async () => {
  await show({});
  await userEvent.click(control("Main contact"));
  await userEvent.type(
    await screen.findByPlaceholderText(/^Search/),
    "Dana Reyes",
  );
  expect(options()).toEqual(["Dana Reyes", "Add “Dana Reyes”"]);
});

test("new names are sent in place of IDs", async () => {
  await show();
  await userEvent.type(control("Name"), "Shelves");
  await pick("Organization", "Bright Co", "Add “Bright Co”");
  await pick("Main contact", "Ada Bright", "Add “Ada Bright”");
  await userEvent.type(control(/^Value/), "$12,500");
  await userEvent.type(control("Expected close date"), "2027-05-01");
  await submit("Add deal");
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent).toEqual([
    {
      request: "POST /deals",
      body: {
        name: "Shelves",
        new_organization_name: "Bright Co",
        new_contact_name: "Ada Bright",
        stage: "New",
        value: 12500,
        probability: 10,
        close_date: "2027-05-01",
      },
    },
  ]);
});

test("a new stage shows its probability and date before saving", async () => {
  await show({ probability: 35 });
  expect(control(/^Probability/)).toHaveValue("35");
  await setStage("Proposal");
  expect(control(/^Probability/)).toHaveValue("50");
  expect(control("Expected close date")).toHaveValue("2027-04-01");
  await setStage("Won");
  expect(control(/^Probability/)).toHaveValue("100");
  expect(control(/^Probability/)).toHaveAttribute("readonly");
  expect(control("Close date")).toHaveValue("2027-03-10");
  await setStage("New");
  expect(control(/^Probability/)).toHaveValue("35");
  expect(control("Expected close date")).toHaveValue("2027-04-01");
});

test("reopening a closed deal shows its expected date again", async () => {
  await show({
    stage: "Won",
    probability: 100,
    close_date: "2027-03-02",
    closed_on: "2027-03-02",
  });
  expect(control("Close date")).toHaveValue("2027-03-02");
  await setStage("Negotiation");
  expect(control("Expected close date")).toHaveValue("2027-04-01");
  await submit("Save");
  await waitFor(() =>
    expect(sent).toEqual([
      { request: "PATCH /deals/9", body: { stage: "Negotiation" } },
    ]),
  );
});

test("only what changed is sent, and what's shown is what's saved", async () => {
  await show({});
  await setStage("Proposal");
  await userEvent.clear(control(/^Probability/));
  await userEvent.type(control(/^Probability/), "60");
  await submit("Save");
  await waitFor(() =>
    expect(sent).toEqual([
      {
        request: "PATCH /deals/9",
        body: { stage: "Proposal", probability: 60 },
      },
    ]),
  );
});

test("an open deal whose contact has moved asks for one who's there", async () => {
  await show({ contact_id: 3, contact_name: "Theo Grant" });
  expect(control("Main contact")).toHaveAccessibleDescription(
    "Theo Grant is no longer at Coastline Outfitters. Choose someone who is.",
  );
  await submit("Save");
  await waitFor(() =>
    expect(control("Main contact")).toHaveAccessibleDescription(
      "Choose a main contact.",
    ),
  );
  expect(sent).toEqual([]);
});

test("a closed deal keeps a contact who has moved", async () => {
  await show({
    contact_id: 3,
    contact_name: "Theo Grant",
    stage: "Lost",
    probability: 0,
    closed_on: "2027-03-01",
    close_date: "2027-03-01",
  });
  expect(control("Main contact")).toHaveTextContent("Theo Grant");
});

test("mistakes are explained beside the field", async () => {
  await show({}, {});
  await userEvent.clear(control("Name"));
  await userEvent.clear(control(/^Value/));
  await userEvent.type(control(/^Value/), "12.50");
  await userEvent.clear(control(/^Probability/));
  await userEvent.type(control(/^Probability/), "101");
  await submit("Save");
  await waitFor(() =>
    expect(control("Name")).toHaveAccessibleDescription("Enter a name."),
  );
  expect(control(/^Value/)).toHaveAccessibleDescription(
    "Enter whole dollars, from 0 to 1,000,000,000.",
  );
  expect(control(/^Probability/)).toHaveAccessibleDescription(
    "Enter a whole number from 0 to 100.",
  );
});

test("a closed deal's date can't be in the future", async () => {
  await show({
    stage: "Won",
    probability: 100,
    close_date: "2027-03-02",
    closed_on: "2027-03-02",
  });
  await userEvent.clear(control("Close date"));
  await userEvent.type(control("Close date"), "2027-03-11");
  await submit("Save");
  await waitFor(() =>
    expect(control("Close date")).toHaveAccessibleDescription(
      "A closed deal's close date can't be in the future.",
    ),
  );
});

test("Escape closes the list before the form", async () => {
  await show();
  await userEvent.click(control("Organization"));
  await screen.findByPlaceholderText(/^Search/);
  await userEvent.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByPlaceholderText(/^Search/)).not.toBeInTheDocument(),
  );
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledOnce();
});

test("a deal started from an organization or a column is already filled in", async () => {
  await show(undefined, {
    organization: { id: 2, name: "Copperline Brewing" },
    stage: "Won",
  });
  const form = within(screen.getByRole("dialog"));
  expect(form.getByLabelText("Organization")).toHaveTextContent(
    "Copperline Brewing",
  );
  expect(form.getByLabelText("Stage")).toHaveTextContent("Won");
  expect(form.getByLabelText("Close date")).toHaveValue("2027-03-10");
});
