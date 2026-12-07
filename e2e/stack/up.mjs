// Bat stack E2E (payOS gia, proxy AI, api, worker, Vite) va giu chay — dung khi viet / chay lai tung spec:
//   node e2e/stack/up.mjs            (cua so 1)
//   E2E_REUSE=1 E2E_SKIP_RESET=1 npx playwright test e2e/specs/xxx.spec.js   (cua so 2)
// Ctrl+C de tat. Muon DB sach: chay lai khong co E2E_SKIP_RESET.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { E2E, apiUrl, beEnv } from "./config.mjs";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const procs = [
  ["payos", "node", ["e2e/stack/fake-payos.mjs"], web, process.env],
  ["ai-proxy", "node", ["e2e/stack/ai-proxy.mjs"], web, process.env],
  ["api", "node", ["src/server.js"], E2E.beApiDir, beEnv()],
  ["worker", "node", ["src/worker.js"], E2E.beApiDir, beEnv()],
  ["web", "npx", ["vite", "--port", String(E2E.webPort), "--strictPort"], web, { ...process.env, VITE_API_URL: apiUrl }],
];

const children = procs.map(([name, cmd, args, cwd, env]) => {
  const p = spawn(cmd, args, { cwd, env, shell: process.platform === "win32" });
  const log = (buf) =>
    buf
      .toString()
      .split(/\r?\n/)
      .filter(Boolean)
      .forEach((l) => console.log(`[${name}] ${l}`));
  p.stdout.on("data", log);
  p.stderr.on("data", log);
  p.on("exit", (code) => console.log(`[${name}] thoat (${code})`));
  return p;
});

const stop = () => {
  children.forEach((p) => p.kill());
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
