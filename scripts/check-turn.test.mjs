// @vitest-environment node
import { expect, test } from "vitest";
import { respond } from "./check-turn.mjs";

const output = `
=== Prettier: passed in 1.0s ===
All matched files use Prettier code style!

=== ESLint: FAILED in 2.3s ===
Board.tsx 4:7 error 'x' is never used
`;

test("the first failure sends Claude back with only what failed", () => {
  const { decision, reason } = respond(output, false);
  expect(decision).toBe("block");
  expect(reason).toContain("'x' is never used");
  expect(reason).not.toContain("Prettier");
});

test("a second failure lets Claude stop, and tells the user", () => {
  const response = respond(output, true);
  expect(response.decision).toBeUndefined();
  expect(response.systemMessage).toContain("'x' is never used");
});

test("a failure before the checks start is sent as it is", () => {
  expect(respond("Accountable needs uv", false).reason).toContain(
    "Accountable needs uv",
  );
});

test("a long failure fits in what Claude Code passes on", () => {
  const long = output + "x".repeat(50_000);
  expect(respond(long, false).reason.length).toBeLessThan(10_000);
});
