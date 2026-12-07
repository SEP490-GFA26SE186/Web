// Truoc moi lan chay E2E: dung lai DB E2E tu dau (xoa schema -> migrate -> seed -> demo be Bin)
// va xoa queue Redis cua E2E, de ket qua khong phu thuoc lan chay truoc.
import { execSync } from "node:child_process";
import net from "node:net";
import { E2E, beEnv } from "./stack/config.mjs";

const redisFlush = (url) =>
  new Promise((resolve, reject) => {
    const u = new URL(url);
    const db = Number(u.pathname.slice(1) || 0);
    const sock = net.createConnection({ host: u.hostname, port: Number(u.port || 6379) }, () => {
      sock.write(`SELECT ${db}\r\nFLUSHDB\r\nQUIT\r\n`);
    });
    sock.on("data", () => {});
    sock.on("end", resolve);
    sock.on("error", reject);
  });

export default async function globalSetup() {
  if (process.env.E2E_SKIP_RESET) return;
  const dbName = new URL(E2E.databaseUrl).pathname.slice(1);
  if (!/e2e/i.test(dbName)) {
    throw new Error(`E2E_DATABASE_URL phai tro toi DB rieng co chu "e2e" trong ten (dang la "${dbName}") — global-setup xoa sach DB nay.`);
  }
  const run = (cmd, input) =>
    execSync(cmd, { cwd: E2E.beApiDir, env: beEnv(), stdio: ["pipe", "inherit", "inherit"], input });

  console.log(`[e2e] dung lai DB ${dbName}`);
  run(`npx prisma db execute --stdin --url "${E2E.databaseUrl}"`, "DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
  run("npx prisma migrate deploy");
  run("npx prisma db seed");
  run("node prisma/seed_demo.js");
  await redisFlush(E2E.redisUrl);
}
