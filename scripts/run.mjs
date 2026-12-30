import { spawn } from "node:child_process";
import path from "node:path";
import { ROOT } from "./setup.mjs";

export const tool = (file) => path.join(ROOT, "node_modules", file);

/** Runs a command and resolves to whether it passed. Output is shown when it ends, unless it's live. */
export function run(name, command, args, { cwd = ROOT, live = false } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(command, args, {
      cwd,
      stdio: live ? "inherit" : "pipe",
    });
    let output = "";
    child.stdout?.on("data", (data) => (output += data));
    child.stderr?.on("data", (data) => (output += data));
    child.on("error", (error) => {
      output +=
        error.code === "ENOENT"
          ? `${command} isn't installed. docs/STATUS.md says how to get it.`
          : error.message;
    });
    child.on("close", (code) => {
      console.log(
        `\n=== ${name}: ${code === 0 ? "passed" : "FAILED"} in ${((Date.now() - started) / 1000).toFixed(1)}s ===\n${output}`,
      );
      resolve(code === 0);
    });
  });
}
