// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { checkNode, needsInstall, setup } from "./setup.mjs";

let root;
let ran;

/** Pretends to run a command, and makes node_modules when it's npm's turn. */
const exec = (failing) => (command, args) => {
  const line = [command, ...args].join(" ");
  ran.push(line);
  if (line.endsWith("ci"))
    mkdirSync(path.join(root, "node_modules"), { recursive: true });
  return { status: failing && line.includes(failing) ? 1 : 0 };
};
const start = (failing) =>
  setup({ root, nodeVersion: "24.15.0", exec: exec(failing), log: () => {} });
const installs = () => ran.filter((line) => line.endsWith("ci")).length;

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "accountable-setup-"));
  writeFileSync(path.join(root, "package-lock.json"), "one");
  ran = [];
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

test("Node.js 24.15 and later are fine, and older ones say what to do", () => {
  for (const version of ["24.15.0", "24.22.3", "26.0.0"])
    expect(() => checkNode(version)).not.toThrow();
  for (const version of ["18.0.0", "24.14.9"])
    expect(() => checkNode(version)).toThrow(
      /24\.15 or later.*https:\/\/nodejs\.org/s,
    );
});

test("missing uv says where to get it, before anything is installed", () => {
  expect(() => start("uv --version")).toThrow(/https:\/\/docs\.astral\.sh\/uv/);
  expect(installs()).toBe(0);
});

test("the first start installs, and the next one doesn't", () => {
  start();
  expect(installs()).toBe(1);
  expect(needsInstall(root)).toBe(false);
  start();
  expect(installs()).toBe(1);
  expect(ran.filter((line) => line.includes("sync --frozen"))).toHaveLength(2);
});

test("a changed package-lock.json, or a missing node_modules, installs again", () => {
  start();
  writeFileSync(path.join(root, "package-lock.json"), "two");
  start();
  expect(installs()).toBe(2);
  rmSync(path.join(root, "node_modules"), { recursive: true });
  start();
  expect(installs()).toBe(3);
});

test("an install that fails says so, and is tried again next time", () => {
  expect(() => start(" ci")).toThrow(/internet connection/);
  expect(
    existsSync(path.join(root, "node_modules", ".accountable-installed")),
  ).toBe(false);
  start();
  expect(needsInstall(root)).toBe(false);
});
