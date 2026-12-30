// npm run dev: installs what's missing, starts the backend and the frontend, and prints the address to open.
import net from "node:net";
import path from "node:path";
import { PYTHON, ROOT, setupOrExit } from "./setup.mjs";

const web = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const api = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000);
const address = `http://localhost:${web}`;

const isFree = (port) =>
  new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolve(true)));
  });

async function answers(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

setupOrExit();

for (const port of [web, api]) {
  if (await isFree(port)) continue;
  console.error(
    `\nPort ${port} is already in use, so Accountable can't start.\nIt may be running already: try ${address} in your browser. If it isn't, close the program that's using the port and try again.\n`,
  );
  process.exit(1);
}

const { concurrently } = await import("concurrently");
// Vite refuses to run twice in one project. The check above already stops that on the same ports, and other ports are fine.
const { result } = concurrently(
  [
    {
      name: "backend",
      command: `"${PYTHON}" -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port ${api} --log-level warning`,
      cwd: ROOT,
    },
    {
      name: "frontend",
      command: `"${process.execPath}" "${path.join(ROOT, "node_modules/vite/bin/vite.js")}" --logLevel warn --bypass-lock`,
      cwd: path.join(ROOT, "frontend"),
    },
  ],
  { killOthersOn: ["failure", "success"], prefix: "name" },
);

let stopped = false;
result
  .then(
    () => 0,
    () => 1,
  )
  .then((code) => {
    stopped = true;
    process.exit(code);
  });

while (
  !stopped &&
  !(
    (await answers(`http://127.0.0.1:${api}/api/meta`)) &&
    (await answers(`http://127.0.0.1:${web}`))
  )
) {
  await new Promise((resolve) => setTimeout(resolve, 150));
}
if (!stopped)
  console.log(
    `\nAccountable is running. Open ${address} in your browser.\nTo stop it, press Ctrl+C here.\n`,
  );
