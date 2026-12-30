// Checks that Node.js and uv are here, and installs the app's libraries when they're missing or out of date.
// Uses only what comes with Node.js, because it runs before anything is installed.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
export const PYTHON = path.join(
  ROOT,
  ".venv",
  ...(process.platform === "win32"
    ? ["Scripts", "python.exe"]
    : ["bin", "python"]),
);

const NEEDED = [24, 15];

export class SetupError extends Error {}

export function checkNode(version = process.versions.node) {
  const [major, minor] = version.split(".").map(Number);
  if (major > NEEDED[0] || (major === NEEDED[0] && minor >= NEEDED[1])) return;
  throw new SetupError(
    `Accountable needs Node.js ${NEEDED.join(".")} or later, and this is ${version}.\nGet the current version from https://nodejs.org, then open a new terminal and try again.`,
  );
}

function fingerprint(root) {
  return createHash("sha256")
    .update(readFileSync(path.join(root, "package-lock.json")))
    .digest("hex");
}

const stamp = (root) =>
  path.join(root, "node_modules", ".accountable-installed");

/** True if node_modules is missing, or was installed from a different package-lock.json. */
export function needsInstall(root) {
  return (
    !existsSync(stamp(root)) ||
    readFileSync(stamp(root), "utf8") !== fingerprint(root)
  );
}

function run(command, args, options = {}) {
  return spawnSync(command, args, { cwd: ROOT, stdio: "inherit", ...options });
}

export function setup({
  root = ROOT,
  nodeVersion = process.versions.node,
  exec = run,
  log = console.log,
} = {}) {
  checkNode(nodeVersion);

  if (exec("uv", ["--version"], { cwd: root, stdio: "ignore" }).status !== 0) {
    throw new SetupError(
      "Accountable needs uv, which looks after its Python parts, and it isn't installed.\nGet it from https://docs.astral.sh/uv/getting-started/installation/, then open a new terminal and try again.",
    );
  }

  if (needsInstall(root)) {
    log(
      "Installing the app's libraries. This needs the internet, and takes a minute or two the first time.",
    );
    // Windows can't start npm directly from a script, so run it through Node.js
    const npm = process.env.npm_execpath;
    const result = npm
      ? exec(process.execPath, [npm, "ci"], { cwd: root })
      : exec("npm", ["ci"], { cwd: root, shell: process.platform === "win32" });
    if (result.status !== 0)
      throw new SetupError(
        "The app's libraries couldn't be installed. Check your internet connection and try again.",
      );
    writeFileSync(stamp(root), fingerprint(root));
  }

  if (exec("uv", ["sync", "--frozen", "--quiet"], { cwd: root }).status !== 0) {
    throw new SetupError(
      "The app's Python parts couldn't be installed. Check your internet connection and try again.",
    );
  }
}

/** Runs setup for a command, and stops it with a plain message if something is missing. */
export function setupOrExit() {
  try {
    setup();
  } catch (error) {
    if (!(error instanceof SetupError)) throw error;
    console.error(`\n${error.message}\n`);
    process.exit(1);
  }
}
