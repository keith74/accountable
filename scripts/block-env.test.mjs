// @vitest-environment node
import { expect, test } from "vitest";
import { editsEnv } from "./block-env.mjs";

test.each([
  { file_path: "/project/.env" },
  { file_path: ".env" },
  { file_path: "/project/frontend/.ENV" },
  { notebook_path: "/project/.env" },
  { command: "echo KEY=1 > .env" },
  { command: 'echo KEY=1 >> "$HOME/project/.env"' },
  { command: "cat <<END >.env\nKEY=1\nEND" },
  { command: "sed -i 's/a/b/' ./.env" },
  { command: "cd /project && cp .env.example .env" },
  { command: "echo KEY=1 | tee -a .env" },
  { command: "rm -f .env; ls" },
  { command: "python3 - <<END\nopen('.env', 'w')\nEND" },
  { command: `node -e "fs.writeFileSync('.env', '')"` },
])("blocks %j", (input) => {
  expect(editsEnv(input)).toBe(true);
});

test.each([
  { file_path: "/project/.env.example" },
  { file_path: "/project/frontend/src/env.ts" },
  { command: "git check-ignore .env" },
  { command: 'grep -rn "\\.env" docs > found.txt' },
  { command: 'git commit -m "Block edits to .env"' },
  { command: "cp a.txt b.txt; ls .env" },
  { command: "cp .env.example .env.test" },
  { command: "node -e 'console.log(process.env.HOME)'" },
  { command: "python3 - <<END\ntext = 'Nobody can edit `.env` here'\nEND" },
  { command: "npm run check" },
  { url: "https://example.com" },
])("allows %j", (input) => {
  expect(editsEnv(input)).toBe(false);
});
