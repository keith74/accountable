import type { Page } from "@playwright/test";
import { choose, day, expect, makeDeal, shown, test } from "./fixtures";

const entries = (page: Page) =>
  page.getByRole("region", { name: "Timeline" }).getByRole("listitem");

async function log(
  page: Page,
  type: "Note" | "Call" | "Email",
  description: string,
  more: { when?: string; followUp?: string } = {},
) {
  await page.getByRole("button", { name: "Log activity" }).click();
  const form = page.getByRole("dialog");
  await form.getByRole("button", { name: type }).click();
  await form.getByLabel("Description").fill(description);
  if (more.when) await form.getByLabel("When it happened").fill(more.when);
  if (more.followUp)
    await form.getByLabel("Follow-up date").fill(more.followUp);
  await form.getByRole("button", { name: "Log activity" }).click();
  await expect(form).toBeHidden();
}

test("log a note, call and email on a contact and a deal, newest first", async ({
  page,
  app,
}) => {
  const { contact, deal } = await makeDeal(app, "Chatty");
  for (const address of [`/contacts/${contact.id}`, `/deals/${deal.id}`]) {
    await page.goto(address);
    await expect(page.getByText("Nothing has happened yet.")).toBeVisible();
    await page.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByLabel("Description")).toHaveAttribute(
      "placeholder",
      "What happened, and what's the next step?",
    );
    await page.keyboard.press("Escape");
    await log(page, "Call", "Rang them", { when: `${day(-2)}T10:00` });
    await log(page, "Email", "Wrote to them", { when: `${day(-3)}T15:30` });
    await log(page, "Note", "They like green");
    await expect(entries(page)).toHaveText([
      /^Note, Today, .*They like green$/,
      /^Call, .*Rang them$/,
      /^Email, .*3:30 PM.*Wrote to them$/,
    ]);
    await page.reload();
    await expect(entries(page)).toHaveCount(3);
    // The contact's page would show the deal's entries as well, so take these away again
    if (address.startsWith("/contacts"))
      for (const left of [2, 1, 0]) {
        await entries(page)
          .first()
          .getByRole("button", { name: /Delete/ })
          .click();
        await page
          .getByRole("alertdialog")
          .getByRole("button", { name: "Delete" })
          .click();
        await expect(entries(page)).toHaveCount(left);
      }
  }
});

test("edit and delete one, but not a stage change", async ({ page, app }) => {
  const { deal } = await makeDeal(app, "Edited");
  await page.goto(`/deals/${deal.id}`);
  await log(page, "Note", "First words");
  await entries(page)
    .first()
    .getByRole("button", { name: "Edit note" })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Call" }).click();
  await page.getByLabel("Description").fill("Second thoughts");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(entries(page)).toHaveText([/^Call, Today, .*Second thoughts$/]);

  await choose(page, "Stage", "Qualified");
  const change = entries(page).filter({
    hasText: "Moved from New to Qualified",
  });
  await expect(change).toBeVisible();
  await expect(change.getByRole("button")).toHaveCount(0);

  await entries(page)
    .filter({ hasText: "Second thoughts" })
    .getByRole("button", { name: "Delete call" })
    .click();
  await page
    .getByRole("alertdialog", { name: "Delete this call?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(entries(page)).toHaveText([/Moved from New to Qualified/]);
});

test("nothing can happen in the future", async ({ page, app }) => {
  const { deal } = await makeDeal(app, "Prophet");
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByLabel("Description").fill("They will say yes");
  await page.getByLabel("When it happened").fill(`${day(1)}T09:00`);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Log activity" })
    .click();
  await expect(page.getByLabel("When it happened")).toHaveAccessibleDescription(
    "This can't be in the future.",
  );
});

test("a follow-up can be marked done, and not done again", async ({
  page,
  app,
}) => {
  const { deal } = await makeDeal(app, "Chaser");
  await page.goto(`/deals/${deal.id}`);
  await log(page, "Call", "Ring back", { followUp: day(-2) });
  await expect(entries(page)).toContainText("Follow-up overdue, 2 days late");
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(entries(page)).toContainText(
    `Follow-up done, was due ${shown(-2)}`,
  );
  await page.reload();
  await page.getByRole("button", { name: "Mark not done" }).click();
  await expect(entries(page)).toContainText("Follow-up overdue, 2 days late");
});

test("a deal's entries show on its main contact's page, with the deal's name", async ({
  page,
  app,
}) => {
  const { contact, deal } = await makeDeal(app, "Shared");
  await page.goto(`/deals/${deal.id}`);
  await log(page, "Call", "Talked about the deal");
  await page.getByRole("link", { name: "Shared Buyer" }).click();
  await expect(page).toHaveURL(new RegExp(`/contacts/${contact.id}$`));
  const entry = entries(page).filter({ hasText: "Talked about the deal" });
  await expect(entry.getByRole("link", { name: "Shared" })).toHaveAttribute(
    "href",
    `/deals/${deal.id}`,
  );
});

test("changing the stage on the deal's page adds its entry and new close date", async ({
  page,
  app,
}) => {
  const { deal } = await makeDeal(app, "Mover");
  await page.goto(`/deals/${deal.id}`);
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText(`Expected close date${shown(30)}`);
  await choose(page, "Stage", "Lost");
  await expect(details).toContainText(`Close date${shown(0)}`);
  await expect(details).toContainText("Probability0%");
  await expect(entries(page).first()).toContainText("Moved from New to Lost");
  await choose(page, "Stage", "Negotiation");
  await expect(details).toContainText(`Expected close date${shown(30)}`);
  await expect(entries(page).first()).toContainText(
    "Moved from Lost to Negotiation",
  );
});
