// Tai khoan: dang ky, xac thuc email, dang nhap (TC-ACC-01 → TC-ACC-03)
import { test, expect, pageAs, Api, NEW_PASSWORD, uid, e2eDb } from "../fixtures.js";

/** Ma xac thuc moi cua tai khoan (email that khong gui trong E2E; DB chi luu hash nen phai sinh qua token service). */
function emailCode(email) {
  const out = e2eDb(
    `const { generateEmailVerificationToken } = await import('./src/modules/auth/token.service.js');
     const u = await prisma.user.findUnique({ where: { email: args[0] } });
     console.log('CODE=' + (await generateEmailVerificationToken(u.id)));`,
    email,
  );
  return out.match(/CODE=(\S+)/)[1];
}

test("TC-ACC-01 dang ky phu huynh tren Web, nhap ma xac thuc email", async ({ page }) => {
  const name = uid("dk");
  const email = `${name}@e2e.storyweaver.local`;
  await page.goto("/register");
  await page.getByLabel("Họ và tên").fill("Phụ huynh E2E");
  await page.getByLabel("Tên đăng nhập *").fill(name);
  await page.getByLabel("Email *").fill(email);
  await page.getByLabel("Mật khẩu *", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Nhập lại mật khẩu *").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await page.waitForURL(/\/parent/);

  await page.getByRole("button", { name: "Nhập mã xác thực" }).click();
  await page.getByLabel("Mã xác thực").fill("sai-ma-xac-thuc");
  await page.getByRole("button", { name: "Xác thực", exact: true }).click();
  await expect(page.getByRole("dialog").locator("p.text-danger")).toBeVisible();
  await page.getByLabel("Mã xác thực").fill(emailCode(email));
  await page.getByRole("button", { name: "Xác thực", exact: true }).click();
  // Dai nhac xac thuc bien mat, BE ghi nhan email da xac thuc.
  // (Loi giao dien da biet: hop thoai dong theo dai nhac nen cau "Email đã được xác thực!" khong kip hien.)
  await expect(page.getByText(/chưa được xác thực/)).toHaveCount(0);
  const api = await Api.login(email, NEW_PASSWORD);
  expect((await api.must("GET", "/auth/me")).user.emailVerifiedAt).toBeTruthy();
});

test("TC-ACC-02 email chua xac thuc thi khong mua duoc goi credit", async ({ browser }) => {
  const api = await Api.registerParent("cxt", { verified: false });
  const page = await pageAs(browser, api);
  await page.goto("/parent/billing");
  await expect(page.getByText(/chưa được xác thực/).first()).toBeVisible();
  const { plans } = await api.must("GET", "/plans");
  const res = await api.post("/payments/plans/checkout", { planId: plans.find((p) => p.code === "CREDIT_20").id });
  expect(res.status).toBe(403);
});

test("TC-ACC-03 dang nhap sai mat khau: bao loi, o lai trang dang nhap", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email hoặc Tên đăng nhập").fill("me.lanhuong@storyweaver.vn");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("sai-mat-khau");
  await page.getByRole("button", { name: /^Đăng nhập/ }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});
