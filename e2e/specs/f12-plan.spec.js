// F-12 Mua goi (TC-F12-01, TC-F12-04)
import { test, expect, pageAs } from "../fixtures.js";
import { freshParent, creditBalance, creditEntries } from "../flows.js";

async function startCheckout(browser) {
  const { api } = await freshParent({ plan: false });
  const page = await pageAs(browser, api);
  await page.goto("/parent/billing");
  await expect(page.getByText("Gói Miễn phí").first()).toBeVisible();
  const card = page.locator("div.card", { has: page.getByRole("heading", { name: "Gói Gia đình (tháng)" }) });
  await card.getByRole("button", { name: "Thanh toán", exact: true }).click();
  await page.waitForURL(/localhost:3199\/checkout\//);
  await expect(page.getByTestId("amount")).toHaveText("49000");
  return { api, page };
}

test("TC-F12-01 mua goi Gia dinh thang -> thanh toan thanh cong, credit duoc cong", async ({ browser }) => {
  const { api, page } = await startCheckout(browser);
  const before = await creditBalance(api);
  await page.getByRole("button", { name: "Thanh toán", exact: true }).click();
  await page.waitForURL(/\/parent\/billing\/result\?orderId=/);
  await expect(page.getByText("Thanh toán thành công")).toBeVisible();

  // 2. Trang goi: goi moi + credit
  await page.goto("/parent/billing");
  await expect(page.getByText("Gói Gia đình (tháng)").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Gia hạn thêm 1 tháng" })).toBeVisible();
  expect(await creditBalance(api)).toBe(before + 20);
  const grant = (await creditEntries(api)).find((e) => e.entryType === "credit_grant" && e.context?.planName === "Gói Gia đình (tháng)");
  expect(grant?.amount).toBe(20);
});

test("TC-F12-04 huy tren trang payOS -> bao da huy, goi khong doi", async ({ browser }) => {
  const { api, page } = await startCheckout(browser);
  await page.getByRole("button", { name: "Hủy thanh toán" }).click();
  await page.waitForURL(/\/parent\/billing\/result\?orderId=.*cancelled=1/);
  await expect(page.getByText("Đã huỷ thanh toán")).toBeVisible();
  await expect(page.getByText("Gói hiện tại không thay đổi.", { exact: false })).toBeVisible();
  await page.goto("/parent/billing");
  await expect(page.getByText("Gói Miễn phí").first()).toBeVisible();
  expect((await api.must("GET", "/subscriptions/me")).plan.code).toBe("FREE");
});
