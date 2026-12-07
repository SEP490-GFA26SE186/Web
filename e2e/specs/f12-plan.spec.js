// F-12 Goi credit (TC-F12-01, TC-F12-04). BE 2026-12-07: goi mua mot lan, credit khong het han;
// mua goi co phi lan dau -> tai khoan Gia dinh vinh vien.
import { test, expect, pageAs } from "../fixtures.js";
import { freshParent, creditBalance, creditEntries } from "../flows.js";

async function startCheckout(browser) {
  const { api } = await freshParent({ plan: false });
  const page = await pageAs(browser, api);
  await page.goto("/parent/billing");
  await expect(page.getByText("Tài khoản Miễn phí").first()).toBeVisible();
  const card = page.locator("div.card", { has: page.getByRole("heading", { name: "Gói 20 credit" }) });
  await card.getByRole("button", { name: "Mua gói", exact: true }).click();
  await page.waitForURL(/localhost:3199\/checkout\//);
  await expect(page.getByTestId("amount")).toHaveText("49000");
  return { api, page };
}

test("TC-F12-01 mua Goi 20 credit -> thanh toan thanh cong, credit duoc cong, mo tai khoan Gia dinh", async ({ browser }) => {
  const { api, page } = await startCheckout(browser);
  const before = await creditBalance(api);
  await page.getByRole("button", { name: "Thanh toán", exact: true }).click();
  await page.waitForURL(/\/parent\/billing\/result\?orderId=/);
  await expect(page.getByText("Thanh toán thành công")).toBeVisible();

  // 2. Trang goi: hang tai khoan moi + credit cong don
  await page.goto("/parent/billing");
  await expect(page.getByText("Tài khoản Gia đình").first()).toBeVisible();
  await expect(page.getByText("Được đăng bán truyện")).toBeVisible();
  expect(await creditBalance(api)).toBe(before + 20);
  const grant = (await creditEntries(api)).find((e) => e.entryType === "credit_grant" && e.context?.kind === "pack");
  expect(grant?.amount).toBe(20);
  expect(grant?.context?.planName).toBe("Gói 20 credit");
  const me = await api.must("GET", "/subscriptions/me");
  expect(me.tier).toBe("family");
  expect(me.limits.canSell).toBe(true);
});

test("TC-F12-04 huy tren trang payOS -> bao da huy, credit va hang tai khoan khong doi", async ({ browser }) => {
  const { api, page } = await startCheckout(browser);
  const before = await creditBalance(api);
  await page.getByRole("button", { name: "Hủy thanh toán" }).click();
  await page.waitForURL(/\/parent\/billing\/result\?orderId=.*cancelled=1/);
  await expect(page.getByText("Đã huỷ thanh toán")).toBeVisible();
  await expect(page.getByText("số credit không thay đổi", { exact: false })).toBeVisible();
  await page.goto("/parent/billing");
  await expect(page.getByText("Tài khoản Miễn phí").first()).toBeVisible();
  expect(await creditBalance(api)).toBe(before);
  expect((await api.must("GET", "/subscriptions/me")).tier).toBe("free");
});
