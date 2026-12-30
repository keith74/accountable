import type { Page } from "@playwright/test";
import { choose, day, expect, makeDeal, read, test } from "./fixtures";
import type { DashboardData } from "../frontend/src/api/queries";

const figure = (page: Page, label: string) =>
  page
    .getByRole("region", { name: "Open pipeline" })
    .locator("dl > div")
    .filter({ hasText: label })
    .locator("dd");
const panel = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });
const usd = (value: number) => `$${value.toLocaleString("en-US")}`;

test.beforeEach(({ app }) => app.seed());

test("the figures match the pipeline's totals and the deals table", async ({
  page,
  app,
}) => {
  await page.goto("/");
  await expect(figure(page, "Open pipeline")).toHaveText(/^\$/);
  const value = await figure(page, "Open pipeline").innerText();
  const expected = await figure(page, "Expected revenue").innerText();
  const bands = page
    .getByRole("list", { name: "Pipeline by stage" })
    .getByRole("link");
  await expect(bands).toHaveCount(5);
  const band = await bands.evaluateAll((links) =>
    links.map((link) => link.getAttribute("aria-label")!),
  );

  await page.goto("/pipeline");
  await expect(page.getByLabel("Open deals")).toContainText(value);
  await expect(page.getByLabel("Open deals")).toContainText(expected);
  for (const stage of ["New", "Qualified", "Proposal", "Negotiation"]) {
    const total = await page
      .getByRole("region", { name: stage, exact: true })
      .locator("p.num")
      .first()
      .innerText();
    expect(band.find((text) => text.startsWith(stage))).toContain(
      `${stage}: ${total} from`,
    );
  }

  // The deals table, added up from its own rows
  await page.goto("/deals");
  await expect(page.getByRole("row").nth(1)).toBeVisible();
  const rows = await page.getByRole("row").allInnerTexts();
  const open = rows.filter((row) =>
    /\b(New|Qualified|Proposal|Negotiation)\b/.test(row),
  );
  const sum = open
    .map((row) => Number(row.match(/\$([\d,]+)/)![1]!.replaceAll(",", "")))
    .reduce((total, each) => total + each, 0);
  expect(usd(sum)).toBe(value);
  expect((await read<DashboardData>(app, "dashboard")).open_value).toBe(sum);
});

test("win a deal, and this month's figures, the charts and the funnel change", async ({
  page,
  app,
}) => {
  const { deal } = await makeDeal(app, "Big one", {
    value: 200_000,
    stage: "Negotiation",
    probability: 75,
  });
  const before = await read<DashboardData>(app, "dashboard");
  await page.goto("/");
  await expect(figure(page, "Revenue won this month")).toHaveText(
    usd(before.won_revenue),
  );
  const funnelWon = page
    .locator("[data-chart=funnel]")
    .getByRole("img", { name: /^Won:/ });
  await expect(funnelWon).toHaveAccessibleName(
    new RegExp(`^Won: \\${usd(before.funnel.at(-1)!.value)},`),
  );

  await page.goto(`/deals/${deal.id}`);
  await choose(page, "Stage", "Won");
  await expect(
    page.getByText("Big one Buyer is now a customer."),
  ).toBeVisible();

  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Dashboard" })
    .click();
  await expect(figure(page, "Deals won this month")).toHaveText(
    String(before.won_count + 1),
  );
  await expect(figure(page, "Revenue won this month")).toHaveText(
    usd(before.won_revenue + 200_000),
  );
  await expect(figure(page, "Open pipeline")).toHaveText(
    usd(before.open_value - 200_000),
  );
  await expect(funnelWon).toHaveAccessibleName(
    new RegExp(`^Won: \\${usd(before.funnel.at(-1)!.value + 200_000)},`),
  );
  const lastMonth = panel(page, "Won by month").getByRole("row").last();
  await expect(lastMonth).toContainText(usd(before.won_revenue + 200_000));
  await expect(lastMonth).toContainText(`${before.won_count + 1} deals`);
  await expect(page.locator("[data-chart=revenue]")).toContainText(
    `$${Math.round((before.won_revenue + 200_000) / 1000)}K`,
  );
});

test("log a follow-up and it's listed, then mark it done and it goes at once", async ({
  page,
  app,
}) => {
  const { contact } = await makeDeal(app, "Chaser");
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Description").fill("Ring about the chaser sample");
  await page.getByLabel("Follow-up date").fill(day(-2));
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Log activity" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Dashboard" })
    .click();
  const followUps = panel(page, "Follow-ups");
  await expect(
    followUps.getByRole("region", { name: "Overdue" }),
  ).toContainText("Ring about the chaser sample");
  await expect(followUps).toContainText("6 overdue");
  await expect(panel(page, "Recent activity")).toContainText(
    "Ring about the chaser sample",
  );
  await followUps
    .getByRole("button", { name: "Mark done: Ring about the chaser sample" })
    .click();
  await expect(followUps).not.toContainText("Ring about the chaser sample");
  await expect(followUps).toContainText("5 overdue");
});

test("at 1280 × 720, both counts and three of each list show without scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await expect(panel(page, "Follow-ups").getByText("5 overdue")).toBeInViewport(
    { ratio: 1 },
  );
  await expect(panel(page, "Late deals").getByText("4 late")).toBeInViewport({
    ratio: 1,
  });
  for (const name of ["Follow-ups", "Late deals", "Recent activity"]) {
    for (const index of [0, 1, 2])
      await expect(
        panel(page, name).getByRole("listitem").nth(index),
      ).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("pointing at a chart shows exact figures", async ({ page, app }) => {
  const { months, stages, funnel } = await read<DashboardData>(
    app,
    "dashboard",
  );
  await page.goto("/");
  // The fifth of twelve months, between the 42 pixels of the axis and the 25 on the right
  const point = async (chart: string) => {
    const box = (await page.locator(`[data-chart=${chart}]`).boundingBox())!;
    await page.mouse.move(
      box.x + 42 + ((box.width - 67) * 4) / 11,
      box.y + box.height / 2,
    );
  };
  await page.locator("[data-chart=deals]").scrollIntoViewIfNeeded();
  await point("revenue");
  await expect(
    page
      .locator("[data-chart=revenue]")
      .getByText(usd(months[4]!.revenue), { exact: true }),
  ).toBeVisible();
  await point("deals");
  await expect(
    page.locator("[data-chart=deals]").getByText(/^\d+ deals? won$/),
  ).toHaveText(
    `${months[4]!.count} ${months[4]!.count === 1 ? "deal" : "deals"} won`,
  );
  await page
    .locator("[data-chart=funnel]")
    .getByRole("img", { name: /^Proposal:/ })
    .hover();
  await expect(page.getByRole("tooltip")).toContainText(
    `Proposal: ${usd(funnel[2]!.value)}`,
  );
  await page
    .getByRole("list", { name: "Pipeline by stage" })
    .getByRole("link", { name: /^Qualified:/ })
    .hover();
  await expect(page.getByRole("tooltip")).toContainText(
    `Qualified: ${usd(stages[1]!.value)} from ${stages[1]!.count} deals`,
  );
});

test("with no data, every section invites the first record", async ({
  page,
  app,
}) => {
  app.seed("--empty");
  await page.goto("/");
  await expect(page.getByText("Nothing overdue")).toBeVisible();
  await expect(page.getByText("No late deals")).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Start here" })
      .getByRole("button", { name: "Add deal" }),
  ).toBeVisible();
  const widths = await page
    .getByRole("list", { name: "Pipeline by stage" })
    .getByRole("listitem")
    .evaluateAll((items) =>
      items.map((item) => Math.round(item.getBoundingClientRect().width)),
    );
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
  for (const [address, button] of [
    ["organizations", "Add organization"],
    ["contacts", "Add contact"],
    ["deals", "Add deal"],
    ["pipeline", "Add deal"],
  ] as const) {
    await page.goto(`/${address}`);
    await page
      .getByRole("main")
      .getByRole("button", { name: button })
      .last()
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
  }
});
