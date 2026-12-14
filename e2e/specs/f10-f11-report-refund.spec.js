// Sau khi mua: bao cao truyen (TC-F10-12) va hoan tien (TC-F11-11, TC-F11-12)
import { test, expect, pageAs, Api, DEMO } from "../fixtures.js";
import { freshParent, publishedListing, buyListing } from "../flows.js";

test.describe.configure({ timeout: 180_000 });

async function boughtStory() {
  const { seller, listing } = await publishedListing({ priceVnd: 70000 });
  const buyer = await freshParent({ plan: false, prefix: "mua", childName: "Bin" });
  await buyListing(buyer.api, listing.id);
  return { seller, listing, buyer };
}

async function requestRefund(page, listing, reason) {
  await page.goto("/parent/orders");
  const row = page.locator("li", { hasText: listing.title });
  await row.getByRole("button", { name: "Yêu cầu hoàn tiền" }).click();
  const dialog = page.getByRole("dialog");
  // Ly do qua ngan bi chan
  await dialog.getByLabel("Lý do hoàn tiền").fill("ngắn");
  await dialog.getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page.getByText("Ba mẹ ghi lý do ít nhất 10 ký tự nhé")).toBeVisible();
  await dialog.getByLabel("Lý do hoàn tiền").fill(reason);
  await dialog.getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page.getByText(/Đã gửi yêu cầu hoàn tiền/)).toBeVisible();
  await expect(row.getByText("Đang chờ hoàn tiền")).toBeVisible();
  return row;
}

async function adminRow(browser, buyer) {
  const admin = await pageAs(browser, await Api.login(DEMO.admin));
  await admin.goto("/admin/refunds");
  return { admin, row: admin.locator("li", { hasText: buyer.api.email }) };
}

test("TC-F10-12 phu huynh da mua bao cao truyen; Specialist thay bao cao va huy bao cao sai", async ({ browser }) => {
  const { listing, buyer } = await boughtStory();
  const page = await pageAs(browser, buyer.api);
  await page.goto(`/parent/marketplace/${listing.id}`);
  await page.getByRole("button", { name: "Báo cáo", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Gây sợ hãi").check();
  await dialog.getByLabel("Mô tả thêm").fill("Trang 3 hơi đáng sợ với bé.");
  await dialog.getByRole("button", { name: "Gửi báo cáo" }).click();
  await expect(page.getByText(/Cảm ơn ba mẹ!/)).toBeVisible();
  await expect(page.getByText(/Đã báo cáo/).first()).toBeVisible();

  const spec = await pageAs(browser, await Api.login(DEMO.specialist));
  await spec.goto("/specialist/reports");
  const group = spec.locator("li.card", { hasText: listing.title });
  await expect(group.getByText("“Trang 3 hơi đáng sợ với bé.”")).toBeVisible();
  await group.getByRole("button", { name: "Hủy báo cáo" }).click();
  // Bao cao roi khoi the "Dang mo", nam o the "Da bac".
  // (Loi giao dien da biet: thong bao "Đã hủy báo cáo" khong hien vi dong bao cao bi go truoc.)
  await expect(group).toHaveCount(0);
  await spec.getByRole("tab", { name: "Đã bác" }).click();
  await expect(group.getByText("“Trang 3 hơi đáng sợ với bé.”")).toBeVisible();
});

test("TC-F11-11 nguoi mua yeu cau hoan tien trong han, Admin duyet -> thu hoi quyen doc, tru doanh thu nguoi ban", async ({ browser }) => {
  const { seller, listing, buyer } = await boughtStory();
  const page = await pageAs(browser, buyer.api);
  await requestRefund(page, listing, "Nội dung không hợp với bé nhà mình");

  const { admin, row } = await adminRow(browser, buyer);
  await row.getByLabel("Mã giao dịch").fill("FT26348000111");
  await row.getByRole("button", { name: /Đã chuyển trả — duyệt/ }).click();
  // Yeu cau roi khoi the "Cho xu ly", nam o the "Da hoan" kem ma giao dich.
  // (Loi giao dien da biet: thong bao "Đã hoàn tiền" luc co luc khong, vi dong yeu cau bi go truoc khi callback chay.)
  await expect(row).toHaveCount(0);
  await admin.getByRole("tab", { name: "Đã hoàn" }).click();
  await expect(row.getByText("Đã hoàn • FT26348000111")).toBeVisible();

  await page.reload();
  await expect(page.locator("li", { hasText: listing.title }).getByText("Đã hoàn tiền")).toBeVisible();
  const e = await seller.api.must("GET", "/sellers/me/earnings");
  expect(Number(e.balance.pendingVnd)).toBe(0);
  expect((await buyer.api.must("GET", `/market/listings/${listing.id}`)).listing.owned).toBe(false);
});

test("TC-F11-12 Admin tu choi hoan tien kem ghi chu -> nguoi mua thay ly do, van con truyen", async ({ browser }) => {
  const { listing, buyer } = await boughtStory();
  const page = await pageAs(browser, buyer.api);
  await requestRefund(page, listing, "Mình bấm nhầm khi mua truyện");

  const { admin, row } = await adminRow(browser, buyer);
  await row.getByLabel("Ghi chú").fill("Truyện đúng như mô tả trên Chợ.");
  await row.getByRole("button", { name: "Từ chối" }).click();
  await expect(row).toHaveCount(0);
  await admin.getByRole("tab", { name: "Đã từ chối" }).click();
  await expect(row.getByText("Ghi chú: Truyện đúng như mô tả trên Chợ.")).toBeVisible();

  await page.reload();
  const order = page.locator("li", { hasText: listing.title });
  await expect(order.getByText("Không được hoàn")).toBeVisible();
  await expect(order.getByText("Quản trị viên: Truyện đúng như mô tả trên Chợ.")).toBeVisible();
  expect((await buyer.api.must("GET", `/market/listings/${listing.id}`)).listing.owned).toBe(true);
});
