import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const port = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const api = `http://127.0.0.1:${process.env.ACCOUNTABLE_API_PORT ?? 8000}`;

// The same in development and when serving the built app: this computer only, never another port, and /api goes to the backend
const server = {
  host: "127.0.0.1",
  port,
  strictPort: true,
  proxy: { "/api": api },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Each port has its own, so that two copies can start at once
  cacheDir: `../node_modules/.vite/${port}`,
  server,
  preview: server,
  build: { chunkSizeWarningLimit: 2000 },
  test: {
    environment: "jsdom",
    setupFiles: ["src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "../scripts/*.test.mjs"],
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/test/**", "src/**/*.test.{ts,tsx}"],
      reporter: ["text-summary", "html"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
