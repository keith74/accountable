// Claude Code runs this before it edits a file or runs a command, and it blocks any edit to a .env file.
import { readFileSync } from "node:fs";
import path from "node:path";

// .env itself, not .env.example or process.env
const ENV = String.raw`(?<![\w.)\]])\.env(?![\w-]|\.\w)`;
const REDIRECT = new RegExp(String.raw`>[>|]?\s*[^\s;|&<>]*${ENV}`, "i");
const WRITER = new RegExp(
  String.raw`\b(cp|mv|rm|ln|dd|tee|sed|perl|touch|truncate|install|rsync|unlink|shred|curl|wget)\b[^\n;|&]*${ENV}`,
  "i",
);
// A script's code can run over many lines. It names the file in quotes, unlike text that only mentions it.
const SCRIPT = new RegExp(
  String.raw`\b(python[\d.]*|node|ruby)\b[^]*["'][^"'\s]*${ENV}["']`,
  "i",
);

export function editsEnv({ file_path, notebook_path, command = "" }) {
  const file = file_path ?? notebook_path ?? "";
  return (
    path.basename(file).toLowerCase() === ".env" ||
    [REDIRECT, WRITER, SCRIPT].some((pattern) => pattern.test(command))
  );
}

if (import.meta.main) {
  const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
  if (editsEnv(tool_input)) {
    console.error(
      "Blocked: .env holds the user's secrets, so don't edit it in any way. Tell the user what to change, and let them do it.",
    );
    process.exit(2);
  }
}
