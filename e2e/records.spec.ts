import type { Page } from "@playwright/test";
import {
  choose,
  day,
  expect,
  make,
  makeDeal,
  pick,
  read,
  shown,
  test,
} from "./fixtures";
import type {
  Contact,
  DashboardData,
  Entry,
} from "../frontend/src/api/queries";

const search = (page: Page) => page.getByRole("searchbox");
const row = (page: Page, name: string) =>
  page
    .getByRole("row")
    .filter({ has: page.getByRole("link", { name, exact: true }) });
const names = async (page: Page) =>
  (await page.getByRole("row").locator("td:first-child").allTextContents()).map(
    (name) => name.trim(),
  );
const matches = (page: Page) =>
  page.getByRole("status").filter({ hasText: /organization|contact|deal/ });
const save = (page: Page, name = "Save") =>
  page.getByRole("dialog").getByRole("button", { name, exact: true }).click();

async function remove(page: Page, name: string) {
  await row(page, name)
    .getByRole("button", { name: `Delete ${name}` })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("alertdialog")).toBeHidden();
}

test("organizations: add, find, sort, edit and delete", async ({
  page,
  app,
}) => {
  // It counts them, so it needs to know how many there are
  app.seed();
  await page.goto("/organizations");
  await expect(matches(page)).toHaveText("25 organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Aardvark Signs");
  await page.getByLabel("Website").fill("aardvark.example.com");
  await page.getByLabel("Industry").fill("Signwriting");
  await save(page, "Add organization");
  await expect(page.getByText("Aardvark Signs added.")).toBeVisible();
  await page.reload();
  await search(page).fill("SIGNWR");
  await expect(row(page, "Aardvark Signs")).toContainText(
    "aardvark.example.com",
  );
  await expect(matches(page)).toHaveText("1 organization");

  await search(page).clear();
  expect((await names(page))[0]).toBe("Aardvark Signs");
  await page.getByRole("button", { name: "Name", exact: true }).click();
  expect((await names(page)).at(-1)).toBe("Aardvark Signs");
  await expect(
    page.getByRole("columnheader", { name: "Name" }),
  ).toHaveAttribute("aria-sort", "descending");
  await page.getByRole("button", { name: "Open value" }).click();
  await page.getByRole("button", { name: "Open value" }).click();
  expect((await names(page))[0]).toBe("Coastline Outfitters");

  await row(page, "Aardvark Signs")
    .getByRole("button", { name: "Edit Aardvark Signs" })
    .click();
  await page.getByLabel("Name").fill("Zebra Signs");
  await save(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await remove(page, "Zebra Signs");
  await expect(row(page, "Zebra Signs")).toHaveCount(0);
  await page.reload();
  await expect(matches(page)).toHaveText("25 organizations");
});

test("contacts: add, find, sort, edit and delete", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name").fill("Aaron Quill");
  await expect(page.getByRole("combobox", { name: "Status" })).toHaveText(
    "Lead",
  );
  await pick(page, "Organization", "tilia", "Tilia Coffee Roasters");
  await page.getByLabel("Job title").fill("Barista");
  await page.getByLabel("Email").fill("aaron@example.com");
  await save(page, "Add contact");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  expect((await names(page))[0]).toBe("Aaron Quill");
  await search(page).fill("barist");
  await expect(row(page, "Aaron Quill")).toContainText("Tilia Coffee Roasters");

  await row(page, "Aaron Quill")
    .getByRole("button", { name: "Edit Aaron Quill" })
    .click();
  await choose(page, "Status", "Qualified");
  await pick(page, "Organization", "", "No organization");
  await save(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await search(page).fill("aaron");
  await expect(row(page, "Aaron Quill")).toContainText("Qualified");
  await expect(row(page, "Aaron Quill")).not.toContainText("Tilia");
  await search(page).clear();

  // People with no organization come last, whichever way it's sorted
  for (let click = 0; click < 2; click++) {
    await page
      .getByRole("button", { name: "Organization", exact: true })
      .click();
    await page.getByRole("button", { name: "Next" }).click();
    expect(await names(page)).toContain("Aaron Quill");
  }
  await remove(page, "Aaron Quill");
  await page.reload();
  await search(page).fill("aaron");
  await expect(page.getByText("Nothing matches")).toBeVisible();
});

test("deals: add, find, sort, edit and delete", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("Awning");
  await pick(page, "Organization", "redfern", "Redfern Logistics");
  await pick(page, "Main contact", "marcus", "Marcus Bell");
  await page.getByLabel("Value in US dollars").fill("12,500");
  await page.getByLabel("Expected close date").fill(day(200));
  await save(page, "Add deal");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  expect((await names(page)).at(-1)).toBe("Awning");
  await expect(row(page, "Awning")).toContainText(
    /Redfern LogisticsMarcus BellNew\$12,50010%/,
  );
  await expect(row(page, "Awning")).toContainText(shown(200));

  await page.getByRole("button", { name: "Stage" }).click();
  await expect(page.getByRole("row").nth(1)).toContainText("New");
  await page.getByRole("button", { name: "Stage" }).click();
  await expect(page.getByRole("row").nth(1)).toContainText("Lost");

  await row(page, "Awning")
    .getByRole("button", { name: "Edit Awning" })
    .click();
  await choose(page, "Stage", "Proposal");
  await expect(page.getByLabel("Probability")).toHaveValue("50");
  await page.getByLabel("Probability").fill("65");
  await save(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await search(page).fill("awn");
  await expect(row(page, "Awning")).toContainText("Proposal$12,50065%");
  await remove(page, "Awning");
  await page.reload();
  await expect(matches(page)).toHaveText(/deals$/);
  await expect(row(page, "Awning")).toHaveCount(0);
});

test("contacts filter by status, together with search", async ({
  page,
  app,
}) => {
  const contacts = await read<Contact[]>(app, "contacts");
  const count = (status: string) =>
    contacts.filter((contact) => contact.status === status).length;
  await page.goto("/contacts");
  const filters = page.getByRole("group", { name: "Status" });
  await expect(filters).toHaveText(
    `All${contacts.length}Lead${count("lead")}Qualified${count("qualified")}Customer${count("customer")}`,
  );
  await filters.getByRole("button", { name: /Lead/ }).click();
  await expect(matches(page)).toHaveText(`${count("lead")} contacts`);
  await search(page).fill("meridian");
  const expected = contacts
    .filter(
      (c) => c.status === "lead" && c.organization_name === "Meridian Hotels",
    )
    .map((c) => c.name);
  expect(expected.length).toBeGreaterThan(0);
  expect(await names(page)).toEqual(expected);
});

test("a late deal has its label in the table and on its page", async ({
  page,
  app,
}) => {
  const { deal } = await makeDeal(app, "Late sign", { close_date: day(-3) });
  const { deal: dueToday } = await makeDeal(app, "Punctual sign", {
    close_date: day(0),
  });
  await page.goto("/deals");
  await expect(
    row(page, "Late sign").getByText("Late", { exact: true }),
  ).toBeVisible();
  await expect(
    row(page, "Punctual sign").getByText("Late", { exact: true }),
  ).toHaveCount(0);
  await page.goto(`/deals/${deal.id}`);
  await expect(
    page
      .getByRole("region", { name: "Details" })
      .getByText("Late", { exact: true }),
  ).toBeVisible();
  await page.goto(`/deals/${dueToday.id}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    shown(0),
  );
  await expect(page.getByText("Late", { exact: true })).toHaveCount(0);
});

test("wrong entries are explained beside the field", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await save(page, "Add organization");
  await expect(page.getByLabel("Name")).toHaveAccessibleDescription(
    "Enter a name.",
  );
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  await page.getByLabel("Name").fill("A");
  await page.getByLabel("Email").fill("not an email");
  await save(page, "Add contact");
  await expect(page.getByLabel("Email")).toHaveAccessibleDescription(
    "Enter an email address, such as name@example.com.",
  );
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("alertdialog", { name: "Discard your changes?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByLabel("Email")).toHaveValue("not an email");
});

test("what only the backend checks is explained beside the field too", async ({
  page,
  allowErrors,
}) => {
  allowErrors(/422/);
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByLabel("Name").fill("Sneaky");
  await page.getByLabel("Website").fill("javascript:alert(1)");
  await save(page, "Add organization");
  await expect(page.getByLabel("Website")).toHaveAccessibleDescription(
    "Enter a web address, such as example.com.",
  );
  await expect(page.getByLabel("Name")).toHaveValue("Sneaky");
});

test("each delete message matches what happens", async ({ page, app }) => {
  const { organization, contact, deal } = await makeDeal(app, "Doomed", {
    stage: "Won",
    value: 4321,
    close_date: day(0),
  });
  await make<Entry>(app, "activities", {
    deal_id: deal.id,
    type: "note",
    description: "One",
    happened_at: new Date(Date.now() - 1000).toISOString(),
  });
  const loner = await make<Contact>(app, "contacts", {
    name: "Loner",
    status: "lead",
  });
  await make<Entry>(app, "activities", {
    contact_id: loner.id,
    type: "note",
    description: "Two",
    happened_at: new Date(Date.now() - 1000).toISOString(),
  });
  const dialog = page.getByRole("alertdialog");

  await page.goto("/contacts");
  await search(page).fill("Loner");
  await row(page, "Loner")
    .getByRole("button", { name: "Delete Loner" })
    .click();
  await expect(dialog).toContainText("Delete Loner?");
  await expect(dialog).toContainText(
    "The 1 activity logged on them will be deleted too.",
  );
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Loner")).toBeVisible();

  await page.goto("/deals");
  await row(page, "Doomed")
    .getByRole("button", { name: "Delete Doomed" })
    .click();
  await expect(dialog).toContainText(
    "Its 1 activity will be deleted too. $4,321 of won revenue will disappear from the dashboard.",
  );
  await dialog.getByRole("button", { name: "Cancel" }).click();

  const before = await read<DashboardData>(app, "dashboard");
  await page.goto(`/organizations/${organization.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toContainText(
    "Its 1 deal and their 1 activity will be deleted. Its 1 contact will stay, with no organization. $4,321 of won revenue will disappear from the dashboard.",
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);
  await expect(matches(page)).toBeVisible();
  const after = await read<DashboardData>(app, "dashboard");
  expect(before.won_revenue - after.won_revenue).toBe(4321);
  expect(
    (await read<Contact>(app, `contacts/${contact.id}`)).organization_id,
  ).toBeNull();
});

test("a main contact can't be deleted until their deal has another one", async ({
  page,
  app,
}) => {
  const { organization, contact, deal } = await makeDeal(app, "Handover");
  await make<Contact>(app, "contacts", {
    name: "Handover Deputy",
    status: "lead",
    organization_id: organization.id,
  });
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(
    "Handover Buyer is the main contact on 1 deal. Choose another main contact for it first.",
  );
  await expect(dialog.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: /Handover/ })).toHaveAttribute(
    "href",
    `/deals/${deal.id}`,
  );

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  await pick(page, "Main contact", "deputy", "Handover Deputy");
  await save(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/contacts$/);
});

test("each record's page shows its linked records, and adding from an organization fills it in", async ({
  page,
  app,
}) => {
  const { organization, contact, deal } = await makeDeal(app, "Linked");
  await page.goto(`/organizations/${organization.id}`);
  await page
    .getByRole("region", { name: "Contacts" })
    .getByRole("link", { name: /Linked Buyer/ })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Linked Buyer" }),
  ).toBeVisible();
  await page
    .getByRole("region", { name: "Deals" })
    .getByRole("link", { name: /Linked/ })
    .click();
  await expect(page).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await expect(
    page.getByRole("link", { name: "Linked Buyer" }),
  ).toHaveAttribute("href", `/contacts/${contact.id}`);
  await page.getByRole("link", { name: "Linked Company" }).click();

  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("combobox", { name: "Organization" })).toHaveText(
    "Linked Company",
  );
  await page.getByLabel("Name").fill("Linked Deputy");
  await save(page, "Add contact");
  await expect(page.getByRole("region", { name: "Contacts" })).toContainText(
    "Linked Deputy",
  );

  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("combobox", { name: "Organization" })).toHaveText(
    "Linked Company",
  );
  await page.getByLabel("Name").fill("Second order");
  await pick(page, "Main contact", "deputy", "Linked Deputy");
  await page.getByLabel("Value in US dollars").fill("500");
  await page.getByLabel("Expected close date").fill(day(10));
  await save(page, "Add deal");
  await expect(page.getByRole("region", { name: "Deals" })).toContainText(
    "Second order",
  );
});

test("add a deal with a new organization and a new contact", async ({
  page,
}) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByLabel("Name").fill("Kiosk");
  await pick(page, "Organization", "Brand New Co", "Add “Brand New Co”");
  await pick(page, "Main contact", "Nora New", "Add “Nora New”");
  await page.getByLabel("Value in US dollars").fill("900");
  await page.getByLabel("Expected close date").fill(day(20));
  await save(page, "Add deal");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goto("/organizations");
  await expect(row(page, "Brand New Co")).toBeVisible();
  await page.goto("/contacts");
  await search(page).fill("Nora New");
  await expect(row(page, "Nora New")).toContainText("Brand New Co");
  await expect(row(page, "Nora New")).toContainText("Lead");
});

test("after a win, its contact can move, and the old deal keeps them", async ({
  page,
  app,
}) => {
  const { contact, deal } = await makeDeal(app, "Goodbye");
  await page.goto(`/deals/${deal.id}`);
  await choose(page, "Stage", "Won");
  await expect(
    page.getByText("Goodbye Buyer is now a customer."),
  ).toBeVisible();
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  await pick(page, "Organization", "pemberton", "Pemberton Law");
  await save(page);
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "Pemberton Law",
  );
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "Goodbye Buyer",
  );
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "Goodbye Company",
  );
});

test("a contact on an open deal can't be moved until it has another main contact", async ({
  page,
  app,
  allowErrors,
}) => {
  allowErrors(/409/);
  const { organization, contact, deal } = await makeDeal(app, "Anchor");
  await make<Contact>(app, "contacts", {
    name: "Anchor Deputy",
    status: "lead",
    organization_id: organization.id,
  });
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  await pick(page, "Organization", "pemberton", "Pemberton Law");
  await save(page);
  const problem = page.getByRole("dialog").getByRole("alert");
  await expect(problem).toContainText(
    "Anchor Buyer is the main contact on 1 open deal. Choose another main contact for it first.",
  );

  // The deal opens in a tab of its own, so the form is still there afterwards
  const opened = page.waitForEvent("popup");
  await problem.getByRole("link", { name: /Anchor/ }).click();
  const other = await opened;
  await expect(other).toHaveURL(new RegExp(`/deals/${deal.id}$`));
  await other.getByRole("button", { name: "Edit" }).click();
  await pick(other, "Main contact", "deputy", "Anchor Deputy");
  await save(other);
  await expect(other.getByRole("dialog")).toBeHidden();
  await other.close();

  await save(page);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("region", { name: "Details" })).toContainText(
    "Pemberton Law",
  );
});
