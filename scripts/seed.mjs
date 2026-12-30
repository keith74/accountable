// npm run seed: resets the database to the sample data, or empties it with --empty. The backend asks first.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { PYTHON, ROOT, setupOrExit } from "./setup.mjs";

setupOrExit();
const { status } = spawnSync(
  PYTHON,
  ["-m", "app.seed", ...process.argv.slice(2)],
  {
    cwd: path.join(ROOT, "backend"),
    stdio: "inherit",
  },
);
process.exit(status ?? 1);
