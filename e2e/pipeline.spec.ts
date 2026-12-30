import type { Locator, Page } from "@playwright/test";
import {
  type AppCopy,
  day,
  expect,
  makeDeal,
  pick,
  read,
  shown,
  test,
} from "./fixtures";
import type { Contact, DashboardData, Deal } from "../frontend/src/api/queries";

const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
const column = (page: Page, stage: string) =>
  page.getByRole("region", { name: stage, exact: true });
const cards = (page: Page, stage: string) =>
  column(page, stage)
    .getByRole("listitem")
    .or(column(page, stage).locator("[data-card]"));
const card = (page: Page, name: string) =>
  page
    .locator("[data-card]")
    .filter({ has: page.getByRole("heading", { name, exact: true }) });
const names = async (page: Page, stage: string) =>
  (await cards(page, stage).getByRole("heading").allTextContents()).map(
    (name) => name.trim(),
  );
const dollars = (text: string) => Number(text.replace(/[^\d]/g, ""));

async function open(page: Page) {
  await page.goto("/pipeline");
  await expect(page.locator("[data-card]").first()).toBeVisible();
}

/** Drags a card with the mouse, to the top or bottom half of another card, or into a column. */
async function drag(
  page: Page,
  name: string,
  to: Locator,
  half: "top" | "bottom" | "middle" = "middle",
) {
  await card(page, name).scrollIntoViewIfNeeded();
  const from = (await card(page, name).boundingBox())!;
  await page.mouse.move(from.x + 60, from.y + 30);
  await page.mouse.down();
  await page.mouse.move(from.x + 70, from.y + 36, { steps: 3 });
  const box = (await to.boundingBox())!;
  const x = box.x + 70;
  // The card is held near its top, so its middle is a little below the pointer
  const y =
    half === "top"
      ? box.y + 6
      : half === "bottom"
        ? box.y + box.height - 4
        : box.y + Math.min(box.height / 2, 60);
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.move(x + 1, y + 1, { steps: 3 });
  await page.waitForTimeout(250);
  await page.mouse.up();
}

/** What the backend has saved, which has to match the board. */
async function savedNames(app: AppCopy, stage: string): Promise<string[]> {
  const deals = await read<Deal[]>(app, "deals");
  return deals
    .filter(
      (deal) =>
        deal.stage === stage && (!deal.closed_on || deal.closed_on >= day(-90)),
    )
    .map((deal) => deal.name);
}

/** The board and the backend agree on a column, before and after a refresh. */
async function expectColumn(
  page: Page,
  app: AppCopy,
  stage: string,
  expected: string[],
) {
  await expect.poll(() => names(page, stage)).toEqual(expected);
  await expect.poll(() => savedNames(app, stage)).toEqual(expected);
  await page.reload();
  await expect(page.locator("[data-card]").first()).toBeVisible();
  expect(await names(page, stage)).toEqual(expected);
}

// Every test starts from the sample data, because places on the board depend on everything else on it
test.beforeEach(({ app }) => app.seed());

test("six columns, with every part of a card and the Late label", async ({
  page,
}) => {
  await open(page);
  expect(await page.locator("[data-board] h2").allTextContents()).toEqual(
    STAGES,
  );
  await expect(card(page, "Clinic signs")).toContainText("$22,600");
  await expect(card(page, "Clinic signs")).toContainText("Alder Veterinary");
  await expect(card(page, "Clinic signs")).toContainText(shown(-14));
  await expect(
    card(page, "Clinic signs").getByRole("img", { name: "Probability 60%" }),
  ).toBeVisible();
  await expect(
    card(page, "Clinic signs").getByText("Late", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("[data-card]").getByText("Late", { exact: true }),
  ).toHaveCount(4);
  await card(page, "Clinic signs").click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Clinic signs" }),
  ).toBeVisible();
});

test("drag to another column, and the deals list shows the new stage and probability", async ({
  page,
}) => {
  await open(page);
  await drag(page, "Window displays", card(page, "Taproom refit"));
  await expect(column(page, "Negotiation")).toContainText("Window displays");
  await expect(
    card(page, "Window displays").getByRole("img", { name: "Probability 75%" }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Deals" })
    .click();
  await expect(
    page.getByRole("row").filter({ hasText: "Window displays" }),
  ).toContainText("Negotiation$18,50075%");
});

test("a card stays where it's dropped, within its column and in another", async ({
  page,
  app,
}) => {
  await open(page);
  expect(await names(page, "New")).toEqual([
    "Window displays",
    "Seasonal shop signs",
    "Yard gate signs",
    "Reading nook",
  ]);
  await drag(page, "Reading nook", card(page, "Window displays"), "top");
  await expectColumn(page, app, "New", [
    "Reading nook",
    "Window displays",
    "Seasonal shop signs",
    "Yard gate signs",
  ]);
  await drag(page, "Reading nook", card(page, "Seasonal shop signs"), "middle");
  await expectColumn(page, app, "New", [
    "Window displays",
    "Seasonal shop signs",
    "Reading nook",
    "Yard gate signs",
  ]);
  await drag(page, "Window displays", card(page, "Yard gate signs"), "bottom");
  await expectColumn(page, app, "New", [
    "Seasonal shop signs",
    "Reading nook",
    "Yard gate signs",
    "Window displays",
  ]);

  await drag(page, "Reading nook", card(page, "Flagship store fit-out"), "top");
  await expectColumn(page, app, "Negotiation", [
    "Reading nook",
    "Flagship store fit-out",
    "Taproom refit",
    "Office partitions",
  ]);
  await drag(
    page,
    "Window displays",
    card(page, "Office partitions"),
    "bottom",
  );
  await expectColumn(page, app, "Negotiation", [
    "Reading nook",
    "Flagship store fit-out",
    "Taproom refit",
    "Office partitions",
    "Window displays",
  ]);
});

test("into an empty column, and far below the last card", async ({
  page,
  app,
}) => {
  await open(page);
  for (const name of [
    "Flagship store fit-out",
    "Taproom refit",
    "Office partitions",
  ]) {
    const { id } = (await read<Deal[]>(app, "deals")).find(
      (deal) => deal.name === name,
    )!;
    await fetch(`${app.api}/api/deals/${id}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"stage":"New"}',
    });
  }
  await page.reload();
  await expect(column(page, "Negotiation")).toContainText("0 deals");
  await expect(cards(page, "Negotiation")).toHaveCount(0);
  const list = column(page, "Negotiation").getByRole("list");
  await drag(page, "Van lettering", list);
  await expectColumn(page, app, "Negotiation", ["Van lettering"]);
  // The column accepts drops over its full height, not only on its cards
  const box = (await list.boundingBox())!;
  expect(box.height).toBeGreaterThan(400);
  await drag(page, "Clinic signs", list, "middle");
  await expect
    .poll(async () => (await names(page, "Negotiation")).toSorted())
    .toEqual(["Clinic signs", "Van lettering"]);
});

test("totals change before a slow save finishes", async ({ page, app }) => {
  await open(page);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/move", async (route) => {
    await held;
    await route.continue();
  });
  await drag(page, "Showroom lighting", card(page, "Taproom refit"));
  // $46,000 leaves Proposal at 50% and joins Negotiation at 75%
  await expect(column(page, "Proposal")).toContainText("$128,500");
  await expect(column(page, "Negotiation")).toContainText("$220,500");
  await expect(column(page, "Negotiation")).toContainText("Expected $167,300");
  await expect(column(page, "Negotiation")).toContainText("4 deals");
  await expect(page.getByLabel("Open deals")).toContainText("$513,400");
  await expect(page.getByLabel("Open deals")).toContainText("$264,055");
  expect(
    (await read<Deal[]>(app, "deals")).find(
      (deal) => deal.name === "Showroom lighting",
    )!.stage,
  ).toBe("Proposal");
  answer();
  await expect
    .poll(async () => (await read<DashboardData>(app, "dashboard")).expected)
    .toBe(264_055);
});

test("a failed save puts the card back and says why", async ({
  page,
  app,
  allowErrors,
}) => {
  allowErrors(/500/);
  await open(page);
  await page.route("**/move", (route) =>
    route.fulfill({
      status: 500,
      json: {
        message: "Something went wrong and nothing was changed. Try again.",
        fields: {},
        deals: [],
      },
    }),
  );
  await drag(page, "Showroom lighting", card(page, "Taproom refit"));
  await expect(
    page.getByText(
      "Showroom lighting went back to where it was. Something went wrong and nothing was changed. Try again.",
    ),
  ).toBeVisible();
  await expect(column(page, "Proposal")).toContainText("$174,500");
  await expectColumn(page, app, "Proposal", [
    "Showroom lighting",
    "Van lettering",
    "Clinic signs",
    "Lobby display wall",
    "Garden shop counters",
  ]);
});

test("drag to Won and back", async ({ page, app }) => {
  await makeDeal(app, "Prize", { close_date: day(40) });
  await open(page);
  await drag(page, "Prize", card(page, "Spa reception"), "top");
  await expect(
    card(page, "Prize").getByRole("img", { name: "Probability 100%" }),
  ).toBeVisible();
  await expect(card(page, "Prize")).toContainText(shown(0));
  // Straight away, while the card is still settling into place
  await drag(page, "Prize", card(page, "Flagship store fit-out"), "top");
  await expect(column(page, "Negotiation")).toContainText("Prize");
  await expect(card(page, "Prize")).toContainText(shown(40));
  await expect(page.getByText("Prize Buyer is now a customer.")).toBeVisible();
  expect(
    (await read<Contact[]>(app, "contacts")).find(
      (contact) => contact.name === "Prize Buyer",
    )!.status,
  ).toBe("customer");
});

test("deals closed over 90 days ago aren't on the board, but are in the table", async ({
  page,
  app,
}) => {
  await makeDeal(app, "Just inside", {
    stage: "Won",
    close_date: day(-90),
    value: 11,
  });
  await makeDeal(app, "Just outside", {
    stage: "Won",
    close_date: day(-91),
    value: 13,
  });
  await open(page);
  await expect(card(page, "Just inside")).toBeVisible();
  await expect(card(page, "Just outside")).toHaveCount(0);
  await expect(column(page, "Won")).toContainText("deals in the last 90 days");
  const shownValues = await cards(page, "Won")
    .locator(".num.font-semibold")
    .allTextContents();
  const total = shownValues.map(dollars).reduce((sum, value) => sum + value, 0);
  await expect(column(page, "Won")).toContainText(
    `$${total.toLocaleString("en-US")}`,
  );
  await page.goto("/deals");
  await expect(
    page.getByRole("row").filter({ hasText: "Just outside" }).first(),
  ).toBeVisible();
});

test("add a deal in a column, and it's at the top at that stage", async ({
  page,
  app,
}) => {
  await open(page);
  await page.getByRole("button", { name: "Add a deal at Proposal" }).click();
  await expect(page.getByRole("combobox", { name: "Stage" })).toHaveText(
    "Proposal",
  );
  await expect(page.getByRole("textbox", { name: "Probability" })).toHaveValue(
    "50",
  );
  await page.getByLabel("Name").fill("Fresh start");
  await pick(page, "Organization", "pember", "Pemberton Law");
  await pick(page, "Main contact", "tessa", "Tessa Lowe");
  await page.getByLabel("Value in US dollars").fill("7000");
  await page.getByLabel("Expected close date").fill(day(15));
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Add deal" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect((await names(page, "Proposal"))[0]).toBe("Fresh start");
  expect((await savedNames(app, "Proposal"))[0]).toBe("Fresh start");
});

test("move a card by keyboard, and open one with Enter", async ({
  page,
  app,
}) => {
  await open(page);
  const press = async (...keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.waitForTimeout(280);
    }
  };
  await card(page, "Window displays").focus();
  await press("Space", "ArrowDown", "ArrowDown", "Space");
  await expectColumn(page, app, "New", [
    "Seasonal shop signs",
    "Yard gate signs",
    "Window displays",
    "Reading nook",
  ]);

  await card(page, "Window displays").focus();
  await press("Space", "ArrowUp", "ArrowRight", "ArrowRight", "Space");
  await expect(card(page, "Window displays")).toBeFocused();
  await expectColumn(page, app, "Proposal", [
    "Showroom lighting",
    "Window displays",
    "Van lettering",
    "Clinic signs",
    "Lobby display wall",
    "Garden shop counters",
  ]);

  // A column with fewer cards takes it at the end
  await card(page, "Garden shop counters").focus();
  await press("Space", "ArrowRight", "Space");
  await expectColumn(page, app, "Negotiation", [
    "Flagship store fit-out",
    "Taproom refit",
    "Office partitions",
    "Garden shop counters",
  ]);

  await card(page, "Taproom refit").focus();
  await press("Space", "ArrowRight", "ArrowDown", "Escape");
  await expectColumn(page, app, "Negotiation", [
    "Flagship store fit-out",
    "Taproom refit",
    "Office partitions",
    "Garden shop counters",
  ]);

  await card(page, "Taproom refit").focus();
  await press("Enter");
  await expect(
    page.getByRole("heading", { level: 1, name: "Taproom refit" }),
  ).toBeVisible();
});

test("move a card and mark a follow-up done with the browser offline", async ({
  page,
  app,
}) => {
  await open(page);
  // Losing Wi-Fi: the browser says it's offline, though this computer can still be reached
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { get: () => false });
    window.dispatchEvent(new Event("offline"));
  });
  await drag(page, "Window displays", card(page, "Reception refit"), "top");
  await expect
    .poll(async () => (await savedNames(app, "Qualified"))[0])
    .toBe("Window displays");
  await card(page, "Taproom refit").click();
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByRole("button", { name: "Mark not done" })).toHaveCount(
    1,
  );
  expect((await read<DashboardData>(app, "dashboard")).follow_ups).toHaveLength(
    14,
  );
});
