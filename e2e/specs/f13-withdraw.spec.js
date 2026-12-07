// F-13 Rut tien nguoi ban (TC-F13-01, TC-F13-04)
import { test, expect, pageAs, Api, DEMO } from "../fixtures.js";
import { freshParent, publishedListing, buyListing, releaseEarningsAsIfDaysLater, bankSavedYesterday } from "../flows.js";

/** Nguoi ban co 56.000d rut duoc (ban 1 truyen 70.000d x 80%, da qua 3 ngay giu). */
async function sellerWithMoney() {
  const { seller, listing } = await publishedListing({ priceVnd: 70000 });
  const buyer = await freshParent({ plan: false, prefix: "mua" });
  await buyListing(buyer.api, listing.id);
  releaseEarningsAsIfDaysLater(4);
  bankSavedYesterday(seller.api.user.id);
  const e = await seller.api.must("GET", "/sellers/me/earnings");
  expect(Number(e.balance.availableVnd)).toBe(56000);
  return seller;
}

async function requestWithdraw(page) {
  await page.goto("/parent/selling");
  await page.getByLabel(/Số tiền rút/).fill("50000");
  await page.getByRole("button", { name: "Rút tiền" }).click();
  await expect(page.getByText("Đã gửi yêu cầu rút tiền")).toBeVisible();
  await expect(page.getByText("Chờ chuyển khoản").first()).toBeVisible();
}

async function adminRow(browser, seller) {
  const admin = await pageAs(browser, await Api.login(DEMO.admin));
  await admin.goto("/admin/withdrawals");
  const row = admin.locator("li, article, div.card").filter({ hasText: seller.api.email }).filter({ has: admin.getByRole("button", { name: "Từ chối" }) }).last();
  return { admin, row };
}

test("TC-F13-01 nguoi ban rut 50.000d, Admin xem tai khoan, chuyen tay va bam Da chuyen khoan", async ({ browser }) => {
  test.setTimeout(240_000);
  const seller = await sellerWithMoney();
  const page = await pageAs(browser, seller.api);
  // 1. Nguoi ban rut 50.000d
  await requestWithdraw(page);

  // 2. Admin: thay day du so tai khoan, ghi ma giao dich, bam Da chuyen khoan
  const { admin, row } = await adminRow(browser, seller);
  await expect(row.getByText("0123456789")).toBeVisible();
  await row.getByLabel(/Mã giao dịch/).fill("FT26340123456");
  // Hop xac nhan ghi so tien + chu tai khoan
  let confirmText = "";
  admin.once("dialog", (d) => {
    confirmText = d.message();
    d.accept();
  });
  await row.getByRole("button", { name: "Đã chuyển khoản" }).click();
  await expect(admin.getByText("Đã ghi nhận chuyển khoản")).toBeVisible();
  expect(confirmText).toContain("50.000đ");
  expect(confirmText).toContain("NGUYEN VAN A");

  await page.reload();
  await expect(page.getByText("Đã chuyển").first()).toBeVisible();
  const e = await seller.api.must("GET", "/sellers/me/earnings");
  expect(Number(e.balance.availableVnd)).toBe(6000);
  expect(e.withdrawals[0].status).toBe("paid");
});

test("TC-F13-04 Admin tu choi kem ly do -> tien dang giu tra lai nguoi ban", async ({ browser }) => {
  test.setTimeout(240_000);
  const seller = await sellerWithMoney();
  const page = await pageAs(browser, seller.api);
  await requestWithdraw(page);
  expect(Number((await seller.api.must("GET", "/sellers/me/earnings")).balance.lockedVnd)).toBe(50000);

  const { admin, row } = await adminRow(browser, seller);
  await row.getByLabel("Lý do từ chối").fill("Sai tên chủ tài khoản");
  await row.getByRole("button", { name: "Từ chối" }).click();
  await expect(admin.getByText("Đã từ chối và trả tiền cho người bán")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Bị từ chối").first()).toBeVisible();
  const e = await seller.api.must("GET", "/sellers/me/earnings");
  expect(Number(e.balance.availableVnd)).toBe(56000);
  expect(Number(e.balance.lockedVnd)).toBe(0);
});
