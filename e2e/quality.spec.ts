import type { Page } from "@playwright/test";
import { type AppCopy, expect, make, makeDeal, read, test } from "./fixtures";
import type {
  Contact,
  Entry,
  Named,
  Organization,
} from "../frontend/src/api/queries";

test.beforeEach(({ app }) => app.seed());

/** Every screen, with the longest names and the biggest numbers on them. */
async function screens(app: AppCopy) {
  const long = "Extraordinarily".repeat(13);
  const { organization, contact, deal } = await makeDeal(
    app,
    long.slice(0, 190),
    { value: 12_500_000 },
  );
  await make<Contact>(app, "contacts", {
    name: long,
    status: "qualified",
    organization_id: organization.id,
    job_title: long,
    email: `${long.slice(0, 180)}@example.com`,
    phone: "+44 (0)20 7946 0123 ext. 4567",
  });
  await make<Organization>(app, "organizations", {
    name: long,
    industry: long,
    website: `example.com/${long.slice(0, 180)}`,
  });
  await make<Entry>(app, "activities", {
    type: "note",
    description: long.repeat(3),
    happened_at: "2026-01-05T10:00:00Z",
    follow_up_on: "2026-01-06",
    deal_id: deal.id,
  });
  return [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    `/organizations/${organization.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
  ];
}

async function open(page: Page, address: string) {
  await page.goto(address);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("status", { name: "Loading" })).toHaveCount(0);
}

test("the menu opens each section", async ({ page }) => {
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Main" });
  for (const name of [
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
    "Dashboard",
  ]) {
    await menu.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(menu.getByRole("link", { name })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test.describe("the check on every test", () => {
  test.fail();

  test("fails on an unexpected console error", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => console.error("on purpose"));
  });

  test("fails on a request that leaves the computer", async ({
    page,
    allowErrors,
  }) => {
    allowErrors(/Failed to load resource|net::/);
    await page.route("https://example.com/**", (route) => route.abort());
    await page.goto("/");
    await page.evaluate(() => fetch("https://example.com/").catch(() => {}));
  });
});

for (const width of [1280, 1440]) {
  test(`no screen scrolls sideways at ${width}, except the board itself`, async ({
    page,
    app,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const address of await screens(app)) {
      await open(page, address);
      const wide = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll("body *")]
          .filter((element) => {
            const { overflowX } = getComputedStyle(element);
            const canScroll =
              element === document.documentElement ||
              overflowX === "auto" ||
              overflowX === "scroll";
            return (
              canScroll &&
              element.scrollWidth > element.clientWidth + 1 &&
              !element.matches("[data-board]")
            );
          })
          .map((element) => `${element.tagName} ${element.className}`),
      );
      expect(wide, address).toEqual([]);
    }
  });
}

test("every control can be reached with Tab, and shows that it's selected", async ({
  page,
  app,
}) => {
  test.setTimeout(90_000);

  /** Presses Tab until it comes back around. Returns the controls it missed, and those that look the same when selected. */
  const walk = async (inside: string) => {
    const total = await page.evaluate((inside) => {
      const controls = [
        ...document.querySelectorAll<HTMLElement>(
          `${inside} :is(a[href], button, input, textarea, select, [tabindex="0"])`,
        ),
      ];
      const usable = controls.filter(
        (control) =>
          control.checkVisibility() &&
          !control.matches(":disabled, [tabindex='-1'], [aria-hidden=true]"),
      );
      usable.forEach((control) => control.setAttribute("data-unreached", ""));
      return usable.length;
    }, inside);
    const plain: string[] = [];
    for (let presses = 0; presses < total + 15; presses++) {
      await page.keyboard.press("Tab");
      const unmarked = await page.evaluate(() => {
        const control = document.activeElement!;
        if (!control.hasAttribute("data-unreached")) return null;
        control.removeAttribute("data-unreached");
        const { outlineStyle, outlineWidth } = getComputedStyle(control);
        return outlineStyle !== "none" && parseFloat(outlineWidth) >= 2
          ? null
          : control.outerHTML.slice(0, 160);
      });
      if (unmarked) plain.push(unmarked);
    }
    const missed = await page
      .locator("[data-unreached]")
      .evaluateAll((controls) =>
        controls.map((control) => control.outerHTML.slice(0, 160)),
      );
    return { total, plain, missed };
  };

  for (const address of await screens(app)) {
    await open(page, address);
    const { total, plain, missed } = await walk("body");
    expect(total, address).toBeGreaterThan(5);
    expect(missed, `${address}: not reached`).toEqual([]);
    expect(plain, `${address}: no sign of being selected`).toEqual([]);
  }
  for (const [address, button] of [
    ["/organizations", "Add organization"],
    ["/contacts", "Add contact"],
    ["/deals", "Add deal"],
  ] as const) {
    await open(page, address);
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const { plain, missed } = await walk("[role=dialog]");
    expect(missed, `${button}: not reached`).toEqual([]);
    expect(plain, `${button}: no sign of being selected`).toEqual([]);
  }
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(
    reducedMotion === "reduce"
      ? "nothing moves when the computer is set to reduce motion"
      : "that check sees movement when there is some",
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.addInitScript(() => {
        const moved = new Set<string>();
        Object.assign(window, { moved });
        const look = () => {
          for (const animation of document.getAnimations()) {
            const { duration, delay } = animation.effect!.getComputedTiming();
            if (Number(duration) + Number(delay) > 20)
              moved.add(
                `${(animation.effect as KeyframeEffect).target?.outerHTML.slice(0, 100)}`,
              );
          }
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
      await open(page, "/pipeline");
      const card = page
        .locator("[data-card]")
        .filter({ hasText: "Window displays" });
      const box = (await card.boundingBox())!;
      await page.mouse.move(box.x + 60, box.y + 30);
      await page.mouse.down();
      await page.mouse.move(box.x + 80, box.y + 160, { steps: 12 });
      await page.mouse.move(box.x + 280, box.y + 160, { steps: 12 });
      await page.mouse.up();
      await page.waitForTimeout(300);
      await page.getByRole("button", { name: "Add a deal at New" }).click();
      await page.getByRole("combobox", { name: "Stage" }).click();
      await page.getByRole("option", { name: "Proposal" }).click();
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Discard" }).click();
      await expect(page.getByRole("dialog")).toBeHidden();
      await page.getByRole("button", { name: /Expected revenue/ }).hover();
      await expect(page.getByRole("tooltip")).toBeVisible();
      const moved = await page.evaluate(() => [
        ...(window as unknown as { moved: Set<string> }).moved,
      ]);
      if (reducedMotion === "reduce") expect(moved).toEqual([]);
      else expect(moved.length).toBeGreaterThan(0);
    },
  );
}

test.describe("at full size", { tag: "@speed" }, () => {
  const middle = (readings: number[]) =>
    readings.toSorted((a, b) => a - b)[Math.floor(readings.length / 2)]!;
  test.beforeEach(({ app }) => app.fillToLimits());

  test("each screen shows its data within 1 second", async ({ page, app }) => {
    test.setTimeout(90_000);
    const [organization, contact, deal] = await Promise.all(
      ["organizations", "contacts", "deals"].map(
        async (kind) => (await read<Named[]>(app, kind))[0]!.id,
      ),
    );
    for (const [address, data] of [
      ["/", "[data-chart=funnel]"],
      ["/organizations", "tbody tr"],
      ["/contacts", "tbody tr"],
      ["/deals", "tbody tr"],
      ["/pipeline", "[data-card]"],
      [`/organizations/${organization}`, "main h1"],
      [`/contacts/${contact}`, "main h1"],
      [`/deals/${deal}`, "main h1"],
    ] as const) {
      const readings: number[] = [];
      for (let time = 0; time < 5; time++) {
        const start = performance.now();
        await page.goto(address, { waitUntil: "commit" });
        await page.locator(data).first().waitFor();
        readings.push(performance.now() - start);
      }
      console.log(`      ${address}: ${Math.round(middle(readings))} ms`);
      expect(middle(readings), address).toBeLessThan(1000);
    }
  });

  test("search keeps up with typing", async ({ page }) => {
    for (const [address, typed] of [
      ["/organizations", "tion 4"],
      ["/contacts", "rson 0"],
      ["/deals", "deal 3"],
    ] as const) {
      await open(page, address);
      await page.evaluate(() => {
        const waits: number[] = [];
        Object.assign(window, { waits });
        // From the key to the picture that follows it
        addEventListener(
          "keydown",
          () => {
            const start = performance.now();
            requestAnimationFrame(() =>
              setTimeout(() => waits.push(performance.now() - start)),
            );
          },
          true,
        );
      });
      await page.getByRole("searchbox").click();
      await page.keyboard.type(typed, { delay: 60 });
      await page.waitForTimeout(200);
      const waits = await page.evaluate(
        () => (window as unknown as { waits: number[] }).waits,
      );
      expect(waits).toHaveLength(typed.length);
      console.log(`      ${address}: ${Math.round(middle(waits))} ms a key`);
      expect(middle(waits), address).toBeLessThan(100);
    }
  });
});
