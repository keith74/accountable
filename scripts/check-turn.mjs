// Claude Code runs this when it finishes a turn. If npm run check:quick fails, it sends Claude back once to fix it, then lets it stop.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { ROOT } from "./setup.mjs";

// Claude Code cuts a hook's output at 10,000 characters
const LONGEST = 9000;

/** What to tell Claude Code after a failure. The first one goes to Claude, and the next one only to the user. */
export function respond(output, alreadyBlocked) {
  const failures = output
    .split(/\n(?==== )/)
    .filter((part) => /^=== .+: FAILED in /.test(part));
  // It can also fail before any check starts, such as when uv is missing
  const details = failures.join("\n") || output;

  if (alreadyBlocked)
    return {
      systemMessage: `npm run check:quick still fails:\n${details.slice(0, LONGEST)}`,
    };
  return {
    decision: "block",
    reason: `npm run check:quick failed. Fix this without weakening a rule or a test:\n${details.slice(0, LONGEST)}`,
  };
}

if (import.meta.main) {
  const { stop_hook_active } = JSON.parse(readFileSync(0, "utf8"));
  const check = spawnSync("npm run check:quick 2>&1", {
    cwd: ROOT,
    shell: true,
    encoding: "utf8",
    maxBuffer: Infinity,
  });
  if (check.status !== 0)
    console.log(JSON.stringify(respond(check.stdout, stop_hook_active)));
}
