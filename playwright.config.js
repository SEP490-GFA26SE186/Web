// E2E Playwright: chi chay local (khong nam trong CI). Can Postgres + Redis + ai/ mock, xem e2e/README.md.
// Playwright tu bat payOS gia, proxy AI, api + worker cua BE va Vite truoc khi chay test.
import { defineConfig, devices } from "@playwright/test";
import { E2E, apiUrl, beEnv, payosUrl, aiProxyUrl, webUrl } from "./e2e/stack/config.mjs";

// E2E_REUSE=1: dung lai stack dang chay (chay tung spec khi viet test)
const REUSE = Boolean(process.env.E2E_REUSE);

const be = (script) => ({
  command: `node ${script}`,
  cwd: E2E.beApiDir,
  env: beEnv(),
  reuseExistingServer: REUSE,
  stdout: "pipe",
  stderr: "pipe",
});

export default defineConfig({
  testDir: "./e2e/specs",
  globalSetup: "./e2e/global-setup.mjs",
  // Cac kich ban dung chung mot DB (cho, vi nguoi ban, hang cho duyet) -> chay tuan tu
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["json", { outputFile: "e2e/results/results.json" }], ["html", { outputFolder: "e2e/results/html", open: "never" }]],
  outputDir: "e2e/results/artifacts",
  use: {
    baseURL: webUrl,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    trace: "retain-on-failure",
    actionTimeout: 20_000,
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: [
    { command: "node e2e/stack/fake-payos.mjs", url: `${payosUrl}/health`, reuseExistingServer: REUSE },
    { command: "node e2e/stack/ai-proxy.mjs", url: `${aiProxyUrl}/health`, reuseExistingServer: REUSE },
    { ...be("src/server.js"), url: `${apiUrl}/health`, timeout: 60_000 },
    // worker khong mo cong: Playwright chi doi lenh khoi dong
    { ...be("src/worker.js"), wait: { stdout: /\[worker\] listening/ }, timeout: 60_000 },
    {
      // Chay tren ban build that: Vite dev bien dich tung trang khi mo lan dau (co luc > 12 s) lam test rot ngau nhien
      command: `npx vite build --outDir e2e/results/web --emptyOutDir && npx vite preview --outDir e2e/results/web --port ${E2E.webPort} --strictPort`,
      url: webUrl,
      env: { ...process.env, VITE_API_URL: apiUrl },
      reuseExistingServer: REUSE,
      timeout: 180_000,
    },
  ],
});
