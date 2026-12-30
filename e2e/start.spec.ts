import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import type { Page } from "@playwright/test";
import { ROOT } from "../scripts/setup.mjs";
import { AppCopy, expect, plainTest } from "./fixtures";

const WEB = 5290;
const API = 8190;
const url = `http://localhost:${WEB}`;

/** The real "npm run dev", as someone at a terminal runs it. */
class Started {
  output = "";
  readonly program: ChildProcess;

  constructor(folder: string) {
    this.program = spawn("npm", ["run", "dev"], {
      cwd: ROOT,
      // Its own process group, so that it can be stopped the way Ctrl+C does it
      detached: true,
      env: {
        ...process.env,
        ACCOUNTABLE_DB: path.join(folder, "new", "test.db"),
        ACCOUNTABLE_WEB_PORT: String(WEB),
        ACCOUNTABLE_API_PORT: String(API),
      },
    });
    for (const stream of [this.program.stdout!, this.program.stderr!])
      stream.on("data", (text) => (this.output += text));
  }

  async ready() {
    await expect
      .poll(() => this.output, { timeout: 30_000 })
      .toContain(`Accountable is running. Open ${url} in your browser.`);
  }

  async pressCtrlC() {
    if (this.program.exitCode !== null || this.program.signalCode !== null)
      return;
    const gone = once(this.program, "exit");
    process.kill(-this.program.pid!, "SIGINT");
    await gone;
  }
}

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { level: 1, name, exact: true });

plainTest.describe("npm run dev", () => {
  plainTest.describe.configure({ mode: "serial", timeout: 60_000 });
  let folder: string;
  let app: Started;

  plainTest.beforeAll(async () => {
    folder = mkdtempSync(path.join(os.tmpdir(), "accountable-start-"));
    app = new Started(folder);
    await app.ready();
  });
  plainTest.afterAll(async () => {
    await app.pressCtrlC();
    rmSync(folder, { recursive: true, force: true });
  });

  plainTest("all five sections show sample data", async ({ page }) => {
    await page.goto(url);
    await expect(page.getByText("$513,400")).toBeVisible();
    const menu = page.getByRole("navigation");
    for (const [name, sample] of [
      ["Organizations", "Alder Veterinary"],
      ["Contacts", "Ines Duarte"],
      ["Deals", "Clinic signs"],
      ["Pipeline", "Clinic signs"],
    ] as const) {
      await menu.getByRole("link", { name }).click();
      await expect(heading(page, name)).toBeVisible();
      await expect(page.getByText(sample).first()).toBeVisible();
    }
  });

  plainTest(
    "each section and record opens from its own address, and Back works",
    async ({ page }) => {
      for (const [address, name] of [
        ["/", "Dashboard"],
        ["/organizations", "Organizations"],
        ["/contacts", "Contacts"],
        ["/deals", "Deals"],
        ["/pipeline", "Pipeline"],
      ] as const) {
        await page.goto(url + address);
        await expect(heading(page, name)).toBeVisible();
      }
      await page.goto(`${url}/deals`);
      await page.getByRole("link", { name: "Clinic signs" }).click();
      await expect(heading(page, "Clinic signs")).toBeVisible();
      await page.reload();
      await expect(heading(page, "Clinic signs")).toBeVisible();
      await page.getByRole("link", { name: "Alder Veterinary" }).click();
      await expect(heading(page, "Alder Veterinary")).toBeVisible();
      await page.goBack();
      await expect(heading(page, "Clinic signs")).toBeVisible();
      await page.goBack();
      await expect(heading(page, "Deals")).toBeVisible();
    },
  );

  plainTest(
    "a deleted record's address says it no longer exists",
    async ({ page, allowErrors }) => {
      allowErrors(/404/);
      const reply = await fetch(`http://127.0.0.1:${API}/api/organizations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: '{"name":"Short lived"}',
      });
      const { id } = (await reply.json()) as { id: number };
      await page.goto(`${url}/organizations/${id}`);
      await expect(heading(page, "Short lived")).toBeVisible();
      await page.getByRole("button", { name: "Delete" }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Delete" })
        .click();
      await expect(heading(page, "Organizations")).toBeVisible();
      await page.goto(`${url}/organizations/${id}`);
      await expect(page.getByRole("alert")).toContainText(
        "This organization doesn't exist. It may have been deleted.",
      );
    },
  );

  plainTest("a taken port stops it with a clear message", async () => {
    // The first copy is still using these ports
    const second = new Started(folder);
    const [code] = await once(second.program, "exit");
    expect(code).toBe(1);
    expect(second.output).toContain(
      `Port ${WEB} is already in use, so Accountable can't start.`,
    );

    // The backend's port, taken by something else
    await app.pressCtrlC();
    const other = net.createServer().listen(API, "127.0.0.1");
    await once(other, "listening");
    const third = new Started(folder);
    expect((await once(third.program, "exit"))[0]).toBe(1);
    expect(third.output).toContain(`Port ${API} is already in use`);
    await new Promise((resolve) => other.close(resolve));
    app = new Started(folder);
    await app.ready();
  });

  plainTest(
    "changes, including a card's place, are still there after a restart",
    async ({ page }) => {
      const names = () =>
        page
          .getByRole("region", { name: "New", exact: true })
          .getByRole("heading", { level: 3 })
          .allTextContents();
      await page.goto(`${url}/pipeline`);
      await expect
        .poll(names)
        .toEqual([
          "Window displays",
          "Seasonal shop signs",
          "Yard gate signs",
          "Reading nook",
        ]);
      await page
        .locator("[data-card]")
        .filter({ hasText: "Window displays" })
        .focus();
      for (const key of ["Space", "ArrowDown", "ArrowDown"]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(280);
      }
      const saved = page.waitForResponse(/\/move$/);
      await page.keyboard.press("Space");
      expect((await saved).ok()).toBe(true);
      await expect
        .poll(names)
        .toEqual([
          "Seasonal shop signs",
          "Yard gate signs",
          "Window displays",
          "Reading nook",
        ]);
      // Nothing should be asking for data while it's stopped
      await page.goto("about:blank");

      await app.pressCtrlC();
      app = new Started(folder);
      await app.ready();
      await page.goto(`${url}/pipeline`);
      await expect
        .poll(names)
        .toEqual([
          "Seasonal shop signs",
          "Yard gate signs",
          "Window displays",
          "Reading nook",
        ]);
    },
  );
});

plainTest(
  "stopping the backend shows the failed state, and Retry works once it's back",
  async ({ page, allowErrors }) => {
    plainTest.setTimeout(60_000);
    allowErrors(/50\d|Failed to load resource/);
    const app = new AppCopy(5291, 8191);
    try {
      await app.start();
      await app.stopBackend();
      await page.goto(`${app.url}/contacts`);
      await expect(page.getByRole("alert")).toContainText("This didn't load");
      await app.startBackend();
      await page.getByRole("button", { name: "Retry" }).click();
      await expect(
        page.getByRole("link", { name: "Ines Duarte" }),
      ).toBeVisible();
    } finally {
      await app.close();
    }
  },
);
