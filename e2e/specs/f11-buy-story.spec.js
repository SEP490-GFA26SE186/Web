// F-11 Mua truyen tren cho (TC-F11-01, TC-F11-04)
import { test, expect, pageAs } from "../fixtures.js";
import { freshParent, publishedListing } from "../flows.js";

test("TC-F11-01 nguoi mua thanh toan VietQR (payOS gia lap) -> mua thanh cong, truyen vao thu vien", async ({ browser }) => {
  test.setTimeout(240_000);
  const { listing } = await publishedListing({ priceVnd: 70000 });
  const buyer = await freshParent({ plan: false, prefix: "mua" });
  const page = await pageAs(browser, buyer.api);

  // 1. Mo truyen, bam Mua
  await page.goto(`/parent/marketplace/${listing.id}`);
  await page.getByRole("button", { name: "Mua 70.000đ" }).click();
  // 2. Trang payOS (gia lap): so tien dung, bam Thanh toan
  await page.waitForURL(/localhost:3199\/checkout\//);
  await expect(page.getByTestId("amount")).toHaveText("70000");
  await page.getByRole("button", { name: "Thanh toán", exact: true }).click();
  // 3. Ve app: mua thanh cong
  await page.waitForURL(/\/parent\/marketplace\/result\?orderId=/);
  await expect(page.getByText("Mua truyện thành công")).toBeVisible();
  const { items } = await buyer.api.must("GET", "/market/owned");
  expect(items.some((x) => JSON.stringify(x).includes(listing.id))).toBeTruthy();
  await page.goto(`/parent/marketplace/${listing.id}`);
  await expect(page.getByText("Ba mẹ đã có truyện này")).toBeVisible();
});

test("TC-F11-04 nhan truyen mien phi khong qua thanh toan, dua len gia sach cua be", async ({ browser }) => {
  test.setTimeout(240_000);
  const { listing } = await publishedListing({ priceVnd: 0 });
  const buyer = await freshParent({ plan: false, prefix: "mua", childName: "Bin" });
  const page = await pageAs(browser, buyer.api);

  await page.goto(`/parent/marketplace/${listing.id}`);
  await page.getByRole("button", { name: "Nhận miễn phí" }).click();
  await expect(page.getByText("Đã nhận truyện — đưa vào tủ sách cho bé nhé!")).toBeVisible();
  await expect(page.getByText("Ba mẹ đã có truyện này")).toBeVisible();
  expect(page.url()).not.toContain("3199");
  // 2. Dua len gia sach cua be
  await page.getByRole("button", { name: "Thêm vào tủ" }).first().click();
  await expect(page.getByText("Đã đưa vào tủ sách của Bin")).toBeVisible();
});
