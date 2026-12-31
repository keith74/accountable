// npm test: runs every test, and fails if any of them fails or the unit tests cover less than 80% of the code. "npm test -- unit" and "npm test -- e2e <file>" run a part.
import { availableParallelism } from "node:os";
import path from "node:path";
import { run, tool } from "./run.mjs";
import { PYTHON, ROOT, setupOrExit } from "./setup.mjs";

const [part, ...rest] = process.argv.slice(2);
if (part && !["unit", "e2e"].includes(part)) {
  console.error(
    'Use "npm test", "npm test -- unit" or "npm test -- e2e <file>".',
  );
  process.exit(1);
}

const frontend = path.join(ROOT, "frontend");
const speedTests = "backend/tests/test_speed.py";

setupOrExit();
let passed = true;

if (part !== "e2e") {
  const results = await Promise.all([
    run(
      "Type check",
      process.execPath,
      [tool("@typescript/native/bin/tsc"), "--noEmit"],
      { cwd: frontend },
    ),
    run("Backend tests", PYTHON, [
      "-m",
      "pytest",
      "-q",
      "-n",
      String(Math.max(2, Math.min(8, Math.floor(availableParallelism() / 3)))),
      // Some of the tests can't cover everything by themselves
      ...(rest.length ? rest : ["--cov", `--ignore=${speedTests}`]),
    ]),
    run(
      "Frontend tests",
      process.execPath,
      [tool("vitest/vitest.mjs"), "run", "--coverage"],
      { cwd: frontend },
    ),
  ]);
  // Timings are only fair when nothing else is running, and without coverage, which makes the app about 15 times slower
  if (!rest.length)
    results.push(
      await run("Backend speed tests", PYTHON, [
        "-m",
        "pytest",
        "-q",
        "-s",
        speedTests,
      ]),
    );
  passed = results.every(Boolean);
}

// These run even if something above failed, so that one run shows every failure
if (part !== "unit") {
  const browserPassed =
    (await run(
      "Build",
      process.execPath,
      [tool("vite/bin/vite.js"), "build", "--logLevel", "warn"],
      { cwd: frontend },
    )) &&
    // A chosen file runs by itself, without the rest of the tests that the speed tests wait for
    (await run(
      "End-to-end tests",
      process.execPath,
      [
        tool("@playwright/test/cli.js"),
        "test",
        ...(rest.length ? ["--no-deps", ...rest] : []),
      ],
      { live: true },
    ));
  passed = passed && browserPassed;
}

console.log(passed ? "\nAll tests passed." : "\nSome tests FAILED. See above.");
process.exit(passed ? 0 : 1);
