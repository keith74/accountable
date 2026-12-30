// npm run check: runs every check and every test, and fails if any of them fails. With --quick, all but the end-to-end tests.
import { run, tool } from "./run.mjs";
import { PYTHON, setupOrExit } from "./setup.mjs";

const isQuick = process.argv.includes("--quick");
const quiet = ["--no-banner", "--redact", "--verbose"];

setupOrExit();

const node = (name, file, ...args) =>
  run(name, process.execPath, [tool(file), ...args]);
const python = (name, ...args) => run(name, PYTHON, ["-m", ...args, "backend"]);

const results = await Promise.all([
  node("Prettier", "prettier/bin/prettier.cjs", "--check", "."),
  node("ESLint", "eslint/bin/eslint.js", ".", "--max-warnings", "0"),
  python("Ruff format", "ruff", "format", "--check"),
  python("Ruff check", "ruff", "check"),
  python("Python types", "ty", "check"),
  run("Secrets in git", "gitleaks", ["git", ".", ...quiet]),
  run("Secrets in files", "gitleaks", [
    "dir",
    ".",
    "--config",
    "gitleaks-files.toml",
    ...quiet,
  ]),
]);

// This checks the TypeScript types too. It runs even if something above failed, so that one run shows every failure.
const tests = ["scripts/test.mjs", ...(isQuick ? ["unit"] : [])];
results.push(await run("npm test", process.execPath, tests, { live: true }));

const passed = results.every(Boolean);
console.log(passed ? "All checks passed." : "Some checks FAILED. See above.");
process.exit(passed ? 0 : 1);
