import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type Page, test as playwright } from "@playwright/test";
import type {
  Contact,
  Organization,
  SavedDeal,
} from "../frontend/src/api/queries";
import { PYTHON } from "../scripts/setup.mjs";

export { expect } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Waits until an address answers. Gives up at once if the program behind it has stopped. */
export async function waitFor(url: string, program?: ChildProcess) {
  for (
    const end = Date.now() + 30_000;
    Date.now() < end && (program?.exitCode ?? null) === null;
    await new Promise((resolve) => setTimeout(resolve, 100))
  ) {
    if (
      await fetch(url).then(
        (reply) => reply.ok,
        () => false,
      )
    )
      return;
  }
  throw new Error(`${url} didn't start`);
}

/** Stops a program that this test started, and waits until it has gone. */
export async function stop(child: ChildProcess | undefined) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const gone = new Promise((resolve) => child.once("exit", resolve));
  child.kill("SIGTERM");
  await gone;
}

/** A copy of the app with its own ports and its own database in a new temporary folder. */
export class AppCopy {
  readonly url: string;
  readonly api: string;
  readonly env: NodeJS.ProcessEnv;
  readonly folder = mkdtempSync(path.join(os.tmpdir(), "accountable-e2e-"));
  lastFile = "";
  private backend?: ChildProcess;
  private frontend?: ChildProcess;

  constructor(web: number, api: number) {
    this.url = `http://localhost:${web}`;
    this.api = `http://127.0.0.1:${api}`;
    this.env = {
      ...process.env,
      // Always this copy's own, whatever was set outside, so that tests can't touch real data
      ACCOUNTABLE_DB: path.join(this.folder, "test.db"),
      ACCOUNTABLE_WEB_PORT: String(web),
      ACCOUNTABLE_API_PORT: String(api),
    };
  }

  async start() {
    await this.startBackend();
    this.frontend = spawn(
      process.execPath,
      [
        path.join(ROOT, "node_modules/vite/bin/vite.js"),
        "preview",
        "--logLevel",
        "error",
        "--bypass-lock",
      ],
      {
        cwd: path.join(ROOT, "frontend"),
        env: this.env,
        stdio: ["ignore", "ignore", "inherit"],
      },
    );
    await waitFor(this.url, this.frontend);
  }

  async startBackend() {
    const port = new URL(this.api).port;
    this.backend = spawn(
      PYTHON,
      [
        "-m",
        "uvicorn",
        "app.main:app",
        "--app-dir",
        "backend",
        "--host",
        "127.0.0.1",
        "--port",
        port,
        "--log-level",
        "warning",
      ],
      {
        cwd: ROOT,
        env: this.env,
        stdio: ["ignore", "ignore", "inherit"],
      },
    );
    await waitFor(`${this.api}/api/meta`, this.backend);
  }

  stopBackend() {
    return stop(this.backend);
  }

  /** Resets this copy's database to the sample data, or empties it. */
  seed(...options: string[]) {
    this.python("-m", "app.seed", "--yes", ...options);
  }

  /** Fills this copy's database to the sizes in R8. */
  fillToLimits() {
    this.python("tests/limits.py", this.env.ACCOUNTABLE_DB!);
  }

  private python(...args: string[]) {
    execFileSync(PYTHON, args, {
      cwd: path.join(ROOT, "backend"),
      env: { ...this.env, PYTHONPATH: path.join(ROOT, "backend") },
      stdio: ["ignore", "ignore", "inherit"],
    });
  }

  async close() {
    await stop(this.frontend);
    await this.stopBackend();
    rmSync(this.folder, { recursive: true, force: true });
  }
}

type Expected = {
  /** Names an error that this test causes on purpose. Any other one still fails the test. */
  allowErrors: (pattern: RegExp) => void;
};

/** Fails a test on an unexpected console error, or a request that leaves the computer. */
export const plainTest = playwright.extend<Expected>({
  allowErrors: [
    async ({ context }, use) => {
      const allowed: RegExp[] = [];
      const problems: string[] = [];
      context.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning")
          problems.push(`${message.text()} (${message.location().url})`);
      });
      context.on("weberror", (error) => problems.push(String(error.error())));
      context.on("request", (request) => {
        const url = new URL(request.url());
        if (
          /^(https?|wss?):$/.test(url.protocol) &&
          !["localhost", "127.0.0.1"].includes(url.hostname)
        )
          problems.push(`Left the computer: ${url}`);
      });
      await use((pattern) => allowed.push(pattern));
      const unexpected = problems.filter(
        (problem) => !allowed.some((pattern) => pattern.test(problem)),
      );
      if (unexpected.length)
        throw new Error(
          `Unexpected problems in the browser:\n${unexpected.join("\n")}`,
        );
    },
    { auto: true },
  ],
});

/** The first worker's ports. Each of the others takes the next ones up. */
type Ports = { web: number; api: number };

/** For most tests: each worker has its own copy of the app, reset to the sample data before each file. */
export const test = plainTest.extend<
  { fresh: void },
  { firstPorts: Ports; app: AppCopy }
>({
  firstPorts: [
    { web: 5273, api: 8100 },
    { scope: "worker", option: true },
  ],
  app: [
    async ({ firstPorts }, use, worker) => {
      const app = new AppCopy(
        firstPorts.web + worker.parallelIndex,
        firstPorts.api + worker.parallelIndex,
      );
      try {
        await app.start();
        await use(app);
      } finally {
        await app.close();
      }
    },
    { scope: "worker", timeout: 90_000 },
  ],
  baseURL: async ({ app }, use) => use(app.url),
  fresh: [
    async ({ app }, use, testInfo) => {
      if (app.lastFile !== testInfo.file) app.seed();
      app.lastFile = testInfo.file;
      await use();
    },
    { auto: true },
  ],
});

/** Reads from the app's own API, to check what's saved or to find a record. */
export async function read<T>(app: AppCopy, address: string): Promise<T> {
  const reply = await fetch(`${app.api}/api/${address}`);
  if (!reply.ok) throw new Error(`${address}: ${reply.status}`);
  return (await reply.json()) as T;
}

/** Adds a record through the API, for a test that starts from it. */
export async function make<T extends object>(
  app: AppCopy,
  address: string,
  body: object,
): Promise<T> {
  const reply = await fetch(`${app.api}/api/${address}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!reply.ok) throw new Error(`${address}: ${await reply.text()}`);
  return (await reply.json()) as T;
}

/** A new organization, contact and deal, so that a test doesn't depend on what another one did. */
export async function makeDeal(app: AppCopy, name: string, more: object = {}) {
  const organization = await make<Organization>(app, "organizations", {
    name: `${name} Company`,
  });
  const contact = await make<Contact>(app, "contacts", {
    name: `${name} Buyer`,
    status: "lead",
    organization_id: organization.id,
  });
  const { deal } = await make<SavedDeal>(app, "deals", {
    name,
    organization_id: organization.id,
    contact_id: contact.id,
    stage: "New",
    value: 1000,
    probability: 10,
    close_date: day(30),
    ...more,
  });
  return { organization, contact, deal };
}

/** A date this many days from today, as the API writes it. */
export function day(offset: number): string {
  const now = new Date();
  const found = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset,
  );
  return `${found.getFullYear()}-${String(found.getMonth() + 1).padStart(2, "0")}-${String(found.getDate()).padStart(2, "0")}`;
}

/** The same date, as the screens write it. */
export function shown(offset: number): string {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset,
  ).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Chooses from one of the searchable lists, by typing. */
export async function pick(
  page: Page,
  label: string,
  typed: string,
  option: string,
) {
  await page.getByRole("combobox", { name: label }).click();
  await page
    .getByPlaceholder(/^Search/)
    .last()
    .fill(typed);
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** Chooses from a plain list. */
export async function choose(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
