// F-14 Thong ke ban hang (TC-F14-01, TC-F14-04)
import { test, expect, pageAs, Api, DEMO } from "../fixtures.js";
import { freshParent, publishedListing, buyListing } from "../flows.js";

test.describe.configure({ mode: "serial" });
let sale;

test.beforeAll(async () => {
  test.setTimeout(240_000);
  sale = await publishedListing({ priceVnd: 70000 });
  const buyer = await freshParent({ plan: false, prefix: "mua" });
  await buyListing(buyer.api, sale.listing.id);
});

test("TC-F14-01 nguoi ban xem tong luot ban / danh gia; Admin xem doanh thu, phan nen tang, phai tra nguoi ban", async ({ browser }) => {
  // 1. Nguoi ban: trang cong khai co thong ke
  const page = await pageAs(browser, sale.seller.api);
  await page.goto("/parent/selling");
  await page.getByRole("link", { name: "Xem trang công khai" }).click();
  await page.waitForURL(/\/parent\/marketplace\/sellers\//);
  const sales = page.locator("div", { hasText: /^Tổng lượt bán/ }).last();
  await expect(sales).toContainText("1");
  await expect(page.getByText("Truyện đang bán")).toBeVisible();
  // Doanh thu cua nguoi ban: 70.000 x 80% dang giu
  const e = await sale.seller.api.must("GET", "/sellers/me/earnings");
  expect(Number(e.balance.pendingVnd)).toBe(56000);

  // 2. Admin: bao cao doanh thu
  const admin = await pageAs(browser, await Api.login(DEMO.admin));
  await admin.goto("/admin/revenue");
  await expect(admin.getByRole("heading", { name: "Báo cáo doanh thu" })).toBeVisible();
  for (const label of ["Khách đã trả", "Phần nền tảng giữ", "Phải trả người bán"]) await expect(admin.getByText(label).first()).toBeVisible();
  const sum = await (await Api.login(DEMO.admin)).must("GET", "/admin/finance/summary?range=30d");
  expect(Number(sum.revenue?.grossRevenue ?? sum.grossRevenue)).toBeGreaterThanOrEqual(70000);
});

test("TC-F14-04 Admin doi khoang thoi gian 7 ngay -> 90 ngay -> 12 thang, so lieu cap nhat", async ({ browser }) => {
  const admin = await pageAs(browser, await Api.login(DEMO.admin));
  await admin.goto("/admin/revenue");
  for (const [label, range] of [["7 ngày", "7d"], ["90 ngày", "90d"], ["12 tháng", "year"]]) {
    const res = admin.waitForResponse((r) => r.url().includes(`/admin/finance/summary?range=${range}`) && r.status() === 200);
    await admin.getByRole("tab", { name: label }).click();
    await res;
    await expect(admin.getByRole("tab", { name: label })).toHaveAttribute("aria-selected", "true");
    await expect(admin.getByText("Khách đã trả").first()).toBeVisible();
  }
});
