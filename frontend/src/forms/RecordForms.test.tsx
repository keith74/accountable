import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, test, vi } from "vitest";
import { answer, contact, organization, render } from "../test/render";
import { ContactForm } from "./ContactForm";
import { OrganizationForm } from "./OrganizationForm";

const COASTLINE = organization(1, "Coastline Outfitters", {
  industry: "Retail",
});
const DANA = contact(1, "Dana Reyes", [1, "Coastline Outfitters"]);
const onClose = vi.fn();
let sent: ReturnType<typeof answer>;

beforeEach(() => {
  onClose.mockReset();
  sent = answer({
    "GET /organizations": [COASTLINE],
    "POST /organizations": COASTLINE,
    "PATCH /organizations/1": COASTLINE,
    "POST /contacts": DANA,
    "PATCH /contacts/1": DANA,
  });
});

const type = (label: RegExp, text: string) =>
  userEvent.type(screen.getByLabelText(label), text);
const submit = async (name: string) => {
  await userEvent.click(screen.getByRole("button", { name }));
};
const saved = () => waitFor(() => expect(onClose).toHaveBeenCalled());

test("a new organization is sent with everything typed", async () => {
  render(<OrganizationForm onClose={onClose} />);
  await type(/^Name/, "  Bright Co ");
  await type(/^Website/, "bright.example.com");
  await submit("Add organization");
  await saved();
  expect(sent).toEqual([
    {
      request: "POST /organizations",
      body: {
        name: "Bright Co",
        website: "bright.example.com",
        industry: "",
        notes: "",
      },
    },
  ]);
});

test("only what changed is sent for an organization that exists", async () => {
  render(<OrganizationForm organization={COASTLINE} onClose={onClose} />);
  expect(screen.getByLabelText(/^Industry/)).toHaveValue("Retail");
  await type(/^Notes/, "Prefers email");
  await submit("Save");
  await saved();
  expect(sent).toEqual([
    { request: "PATCH /organizations/1", body: { notes: "Prefers email" } },
  ]);
});

test("a new contact is a lead, at the organization it was started from", async () => {
  render(<ContactForm organization={COASTLINE} onClose={onClose} />);
  await type(/^Name/, "Ada Bright");
  await submit("Add contact");
  await saved();
  expect(sent).toEqual([
    {
      request: "POST /contacts",
      body: {
        name: "Ada Bright",
        status: "lead",
        job_title: "",
        email: "",
        phone: "",
        organization_id: 1,
      },
    },
  ]);
});

test("a contact can leave their organization, and change status", async () => {
  render(<ContactForm contact={DANA} onClose={onClose} />);
  await userEvent.click(screen.getByLabelText(/^Organization/));
  await userEvent.click(
    await screen.findByRole("option", { name: "No organization" }),
  );
  await userEvent.click(screen.getByLabelText("Status"));
  await userEvent.click(
    await screen.findByRole("option", { name: "Customer" }),
  );
  await submit("Save");
  await saved();
  expect(sent).toEqual([
    {
      request: "PATCH /contacts/1",
      body: { status: "customer", organization_id: null },
    },
  ]);
});

test("an email address that isn't one is explained beside the field", async () => {
  render(<ContactForm contact={DANA} onClose={onClose} />);
  await type(/^Email/, "dana@");
  await submit("Save");
  await waitFor(() =>
    expect(screen.getByLabelText(/^Email/)).toHaveAccessibleDescription(
      "Enter an email address, such as name@example.com.",
    ),
  );
  expect(sent).toEqual([]);
});
