// Helper dung chung cho E2E: dang nhap qua UI, goi API BE de dung dieu kien truoc (precondition),
// dieu khien payOS gia / proxy AI.
import { execFileSync } from "node:child_process";
import { test as base, expect, request as pwRequest } from "@playwright/test";
import { E2E, apiUrl, beEnv, payosUrl, aiProxyUrl } from "./stack/config.mjs";

export const PASSWORD = "123456";
export const KID_PIN = "1234";
export const NEW_PASSWORD = "e2ePass123"; // tai khoan tao trong test (BE yeu cau >= 8 ky tu)
export const DEMO = {
  parent: "me.lanhuong@storyweaver.vn",
  specialist: "kdv@storyweaver.vn",
  admin: "admin@storyweaver.vn",
};

/** Chuoi khong trung giua cac lan chay (email, ten truyen...). */
export const uid = (p = "e2e") => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Chay mot doan lenh tren DB E2E bang Prisma client cua BE (bien `prisma`, `args`). Chi de dung dieu kien truoc. */
export function e2eDb(code, ...args) {
  if (!/e2e/i.test(new URL(E2E.databaseUrl).pathname)) throw new Error("e2eDb chi chay tren DB co chu e2e trong ten");
  const script = `import('./src/config/index.js').then(async ({ prisma }) => {
    const args = process.argv.slice(1);
    ${code}
    await prisma.$disconnect();
  });`;
  return execFileSync("node", ["-e", script, "--", ...args], { cwd: E2E.beApiDir, env: beEnv(), encoding: "utf8" });
}

/** Dang nhap bang form /login, cho toi khi vao cong cua vai tro. */
export async function loginUI(page, identity, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email hoặc Tên đăng nhập").fill(identity);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: /^Đăng nhập/ }).click();
  await page.waitForURL(/\/(parent|specialist|admin)(\/|$)/);
}

/** Client API BE (Bearer token) cho buoc chuan bi / kiem tra ket qua. */
export class Api {
  constructor(ctx, token) {
    this.ctx = ctx;
    this.token = token;
  }

  static async login(identity, password = PASSWORD) {
    const ctx = await pwRequest.newContext();
    const res = await ctx.post(`${apiUrl}/auth/login`, { data: { emailOrUsername: identity, password } });
    if (!res.ok()) throw new Error(`login ${identity}: ${res.status()} ${await res.text()}`);
    const { data } = await res.json();
    const api = new Api(ctx, data.tokens.accessToken);
    api.user = data.user;
    api.refreshToken = data.tokens.refreshToken;
    return api;
  }

  /**
   * Dang ky phu huynh moi (tai khoan Mien phi), tra Api da dang nhap. Mac dinh coi nhu da xac thuc email:
   * BE chan mua goi / mua truyen / nop ho so ban / dang ban / rut tien khi email chua xac thuc.
   */
  static async registerParent(prefix = "ph", { verified = true } = {}) {
    const ctx = await pwRequest.newContext();
    const name = uid(prefix);
    const body = { email: `${name}@e2e.storyweaver.local`, username: name, password: NEW_PASSWORD, fullName: `Phụ huynh ${name}` };
    const res = await ctx.post(`${apiUrl}/auth/register`, { data: body });
    if (!res.ok()) throw new Error(`register: ${res.status()} ${await res.text()}`);
    await ctx.dispose();
    if (verified) e2eDb("await prisma.user.update({ where: { email: args[0] }, data: { emailVerifiedAt: new Date() } });", body.email);
    const api = await Api.login(body.email, NEW_PASSWORD);
    api.email = body.email;
    return api;
  }

  async call(method, path, data, retried = false) {
    let res;
    try {
      res = await this.ctx.fetch(`${apiUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.token}` },
        ...(data !== undefined && { data }),
      });
    } catch (err) {
      // Socket keep-alive bi BE dong trong luc test bi chan (execSync o flows.js) -> thu lai mot lan
      // voi request idempotent; request chua toi duoc BE nen khong lap tac dung.
      if (!retried && /ECONNRESET|socket hang up/.test(err.message) && ["GET", "PUT", "DELETE"].includes(method)) {
        return this.call(method, path, data, true);
      }
      throw err;
    }
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* khong phai JSON */
    }
    return { status: res.status(), body: json, data: json?.data };
  }

  get = (p) => this.call("GET", p);
  post = (p, d = {}) => this.call("POST", p, d);
  put = (p, d = {}) => this.call("PUT", p, d);
  patch = (p, d = {}) => this.call("PATCH", p, d);
  del = (p) => this.call("DELETE", p);

  /** Goi API, bat buoc 2xx, tra data. */
  async must(method, path, data) {
    const r = await this.call(method, path, data);
    if (r.status >= 300) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.data;
  }

  dispose = () => this.ctx.dispose();
}

/** Trang moi (context rieng) da dang nhap bang token cua api: nhieu vai tro trong cung mot kich ban. */
// Context mo bang pageAs duoc dong sau moi test (fixture tu dong o cuoi file)
const openContexts = [];

export async function pageAs(browser, api) {
  const context = await browser.newContext();
  openContexts.push(context);
  const session = { user: api.user, accessToken: api.token, refreshToken: api.refreshToken };
  await context.addInitScript((s) => {
    if (!localStorage.getItem("sw_auth")) localStorage.setItem("sw_auth", JSON.stringify(s));
  }, session);
  return context.newPage();
}

/** Bat nhanh loi o ai/ mock cho lan goi tiep theo (vd '/v1/images/portrait', 'SAFETY_BLOCKED'). */
export async function forceAiError(path, code, times = 1) {
  const res = await fetch(`${aiProxyUrl}/__e2e/force`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, code, times }),
  });
  expect(res.ok).toBeTruthy();
}

export async function resetAiErrors() {
  await fetch(`${aiProxyUrl}/__e2e/reset`, { method: "POST" });
}

/** Gui lai webhook PAID cua payOS gia cho mot don (kiem tra giao hang mot lan). */
export async function resendPayosWebhook(orderCode) {
  const res = await fetch(`${payosUrl}/__e2e/webhook/${orderCode}`, { method: "POST" });
  return res.json();
}

/** Cho mot dieu kien phia BE (vd truyen sinh xong) bang cach hoi lai. */
export async function waitFor(fn, { timeout = 60_000, interval = 1000, message = "dieu kien" } = {}) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (last) return last;
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error(`Het thoi gian cho ${message}`);
}

export const test = base.extend({
  closePageAsContexts: [
    // eslint-disable-next-line no-empty-pattern -- Playwright bat buoc destructure tham so dau
    async ({}, use) => {
      await use();
      await Promise.all(openContexts.splice(0).map((c) => c.close().catch(() => {})));
    },
    { auto: true },
  ],
});
export { expect };
