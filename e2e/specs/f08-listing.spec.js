// F-08 Dang ban ban sao go ca nhan hoa (TC-F08-01, TC-F08-04)
import { test, expect, pageAs } from "../fixtures.js";
import { freshParent, readyStory, approvedSeller } from "../flows.js";

async function sell(browser, { price }) {
  const { api, character } = await freshParent({ childName: "Bin" });
  const story = await readyStory(api, character, { title: "Bin đi học vẽ" });
  await approvedSeller(api);
  const page = await pageAs(browser, api);

  // 1. Mo truyen -> "Dang ban truyen nay"
  await page.goto(`/parent/studio/${story.id}`);
  await page.getByRole("link", { name: "Đăng bán truyện này" }).click();
  await expect(page.getByRole("heading", { name: "Đăng bán truyện" })).toBeVisible();
  // 2. Ten chung cho nhan vat + gia
  await page.getByPlaceholder("Nhập tên truyện khi đăng bán").fill(price ? "Bạn nhỏ đi học vẽ" : "Bạn nhỏ đi học vẽ (miễn phí)");
  await page.getByLabel(`Tên chung cho ${character.name}`).fill("Bé Mây");
  if (price) await page.getByPlaceholder("Nhập giá bán (đồng)").fill(String(price));
  else await page.getByRole("switch", { name: "Miễn phí" }).click();
  // 3. Gui duyet
  await page.getByRole("button", { name: "Gửi chuyên gia duyệt" }).click();
  await expect(page.getByText("Đã gửi truyện cho chuyên gia duyệt")).toBeVisible();
  return { api, story, page, character };
}

test("TC-F08-01 nguoi ban gui ban sao go ten that, gia 50.000d", async ({ browser }) => {
  const { api, page } = await sell(browser, { price: 50000 });
  await page.goto("/parent/selling");
  const row = page.locator("li", { hasText: "Bạn nhỏ đi học vẽ" });
  await expect(row.getByText("Chờ duyệt")).toBeVisible();
  await expect(row.getByText("50.000đ")).toBeVisible();
  const { listings } = await api.must("GET", "/listings/mine");
  expect(listings[0].status).toBe("submitted");
  expect(listings[0].priceVnd).toBe(50000);
});

test("TC-F08-04 nguoi ban dang truyen mien phi (0d)", async ({ browser }) => {
  const { api, page } = await sell(browser, { price: 0 });
  await page.goto("/parent/selling");
  const row = page.locator("li", { hasText: "Bạn nhỏ đi học vẽ (miễn phí)" });
  await expect(row.getByText("Miễn phí", { exact: true })).toBeVisible();
  const { listings } = await api.must("GET", "/listings/mine");
  expect(listings[0].priceVnd).toBe(0);
});
