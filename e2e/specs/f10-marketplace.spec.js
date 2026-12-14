// F-10 Cho truyen: loc, sap xep, tim kiem (TC-F10-01, TC-F10-04)
import { test, expect, pageAs, uid } from "../fixtures.js";
import { freshParent, publishedListing } from "../flows.js";

test.describe.configure({ mode: "serial" });

let paid;
let free;
let buyer;
const tag = uid("cho").slice(-6);

test.beforeAll(async () => {
  test.setTimeout(240_000);
  paid = await publishedListing({ priceVnd: 30000, title: `Truyện chợ ${tag} có phí` });
  free = await publishedListing({ priceVnd: 0, title: `Truyện chợ ${tag} miễn phí` });
  buyer = await freshParent({ plan: false, prefix: "mua" });
});

const pick = async (page, label, option) => {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};

test("TC-F10-01 loc theo nang luc, do tuoi, gia; doi cach sap xep", async ({ browser }) => {
  const page = await pageAs(browser, buyer.api);
  await page.goto("/parent/marketplace");
  await page.getByPlaceholder(/Tìm theo tên truyện/).fill(`Truyện chợ ${tag}`);
  await expect(page.getByText(paid.listing.title)).toBeVisible();
  await expect(page.getByText(free.listing.title)).toBeVisible();

  // 2. Nang luc cua chuyen mau (Ky nang quan he) + 6 tuoi + gia 20.000-50.000d
  const competency = paid.story.topic.skill?.nameVi ?? "Kỹ năng quan hệ";
  await page.getByRole("tab", { name: new RegExp(competency) }).click();
  await expect(page.getByRole("tab", { name: new RegExp(competency) })).toHaveAttribute("aria-selected", "true");
  await pick(page, "Độ tuổi", "6 tuổi");
  await pick(page, "Giá", "20.000–50.000đ");
  await expect(page.getByText(paid.listing.title)).toBeVisible();
  await expect(page.getByText(free.listing.title)).toHaveCount(0);

  // 3. Doi sap xep ("Ban chay" la mac dinh nen chon sau): moi cach deu tra ket qua; "Gia thap" -> truyen mien phi dung truoc
  await pick(page, "Giá", "Tất cả");
  for (const [sort, value] of [["Mới nhất", "newest"], ["Đánh giá cao", "rating"], ["Bán chạy", "best_selling"], ["Giá thấp", "price_asc"]]) {
    const res = page.waitForResponse((r) => r.url().includes("/market/listings") && r.url().includes(`sort=${value}`) && r.status() === 200);
    await pick(page, "Sắp xếp", sort);
    await res;
    await expect(page.getByText(paid.listing.title)).toBeVisible();
  }
  await expect(page.getByText(free.listing.title)).toBeVisible();
  const body = await page.locator("main").innerText();
  expect(body.indexOf(free.listing.title)).toBeLessThan(body.indexOf(paid.listing.title));
});

test("TC-F10-04 tim khong thay truyen -> man trong, bam Xoa bo loc", async ({ browser }) => {
  const page = await pageAs(browser, buyer.api);
  await page.goto("/parent/marketplace");
  await page.getByPlaceholder(/Tìm theo tên truyện/).fill("zzzz");
  await expect(page.getByText("Chưa có truyện phù hợp với bộ lọc")).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
  await expect(page.getByPlaceholder(/Tìm theo tên truyện/)).toHaveValue("");
  await expect(page.getByText(paid.listing.title)).toBeVisible();
});
