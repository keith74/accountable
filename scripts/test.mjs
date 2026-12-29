// npm test: runs every test, and fails if any of them fails. "npm test -- unit" and "npm test -- e2e <file>" run a part.
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import path from "node:path";
import { PYTHON, ROOT, setupOrExit } from "./setup.mjs";

const [part, ...rest] = process.argv.slice(2);
if (part && !["unit", "e2e"].includes(part)) {
  console.error('Use "npm test", "npm test -- unit" or "npm test -- e2e <file>".');
  process.exit(1);
}

const frontend = path.join(ROOT, "frontend");
const tool = (file) => path.join(ROOT, "node_modules", file);

/** Runs a command and resolves to whether it passed. Output is shown when it ends, unless it's live. */
function run(name, command, args, { cwd = ROOT, live = false } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(command, args, { cwd, stdio: live ? "inherit" : "pipe" });
    let output = "";
    child.stdout?.on("data", (data) => (output += data));
    child.stderr?.on("data", (data) => (output += data));
    child.on("error", (error) => (output += error.message));
    child.on("close", (code) => {
      console.log(`\n=== ${name}: ${code === 0 ? "passed" : "FAILED"} in ${((Date.now() - started) / 1000).toFixed(1)}s ===\n${output}`);
      resolve(code === 0);
    });
  });
}

setupOrExit();
let passed = true;

if (part !== "e2e") {
  const results = await Promise.all([
    run("Type check", process.execPath, [tool("typescript/bin/tsc"), "--noEmit"], { cwd: frontend }),
    run("Backend tests", PYTHON, ["-m", "pytest", "-q", "-n", String(Math.max(2, Math.min(8, Math.floor(availableParallelism() / 3)))), ...rest]),
    run("Frontend tests", process.execPath, [tool("vitest/vitest.mjs"), "run"], { cwd: frontend }),
  ]);
  passed = results.every(Boolean);
}

// These run even if something above failed, so that one run shows every failure
if (part !== "unit") {
  const browserPassed =
    (await run("Build", process.execPath, [tool("vite/bin/vite.js"), "build", "--logLevel", "warn"], { cwd: frontend })) &&
    // A chosen file runs by itself, without the rest of the tests that the speed tests wait for
    (await run("End-to-end tests", process.execPath, [tool("@playwright/test/cli.js"), "test", ...(rest.length ? ["--no-deps", ...rest] : [])], { live: true }));
  passed = passed && browserPassed;
}

console.log(passed ? "\nAll tests passed." : "\nSome tests FAILED. See above.");
process.exit(passed ? 0 : 1);
