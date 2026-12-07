// F-06 Hoan tat truyen + gia sach (TC-F06-01, TC-F06-04)
import { test, expect, pageAs } from "../fixtures.js";
import { freshParent, createTopicStory, generateStory, reviewStory, getStory } from "../flows.js";

test("TC-F06-01 chi hoan tat duoc khi du moi trang; xong giong doc thi dua len gia sach cua be", async ({ browser }) => {
  const { api, character, child } = await freshParent({ childName: "Bin" });
  const story = await createTopicStory(api, character, { title: "Truyện hoàn tất" });
  await generateStory(api, story.id);

  const page = await pageAs(browser, api);
  await page.goto(`/parent/studio/${story.id}`);
  // 1-2. Xoa chu trang 3 -> Hoan tat bi chan, chi ro trang thieu
  const page3 = page.locator("article", { has: page.getByRole("heading", { name: /^Trang 3/ }) });
  const original = await page3.locator("textarea").inputValue();
  await page3.locator("textarea").fill("");
  await page3.getByRole("button", { name: "Lưu trang" }).click();
  await expect(page.getByText("Đã lưu trang 3")).toBeVisible();
  await page.getByRole("button", { name: "Hoàn tất" }).click();
  await expect(page.getByText(/Còn 1 chỗ chưa viết xong/)).toBeVisible();
  expect((await getStory(api, story.id)).reviewedAt).toBeNull();
  // Chua hoan tat thi chua co khung gia sach
  await expect(page.getByRole("heading", { name: "Giá sách của bé" })).toHaveCount(0);

  // 3. Viet lai trang 3 -> Hoan tat duoc
  await page3.locator("textarea").fill(original);
  await page3.getByRole("button", { name: "Lưu trang" }).click();
  await expect(page.getByText("Đã lưu trang 3")).toBeVisible();
  await page.getByRole("button", { name: "Hoàn tất" }).click();
  await expect(page.getByText(/Đã hoàn tất/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Giọng đọc đã sẵn sàng" })).toBeVisible({ timeout: 90_000 });

  // 4. Dua len gia sach cua be Bin
  const shelf = page.locator("div.card", { has: page.getByRole("heading", { name: "Giá sách của bé" }) });
  await shelf.getByRole("button", { name: "Đưa lên giá" }).click();
  await expect(page.getByText("Đã đưa lên giá sách của Bin")).toBeVisible();
  await expect(shelf.getByText("Đã có trên giá sách")).toBeVisible();
  const check = await api.must("GET", `/bookshelf/check/${story.id}`);
  expect(JSON.stringify(check)).toContain(child.id);
});

test("TC-F06-04 sua trang sau khi hoan tat -> chua san sang cho tre den khi hoan tat lai va doc lai trang do", async ({ browser }) => {
  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character, { title: "Truyện sửa sau hoàn tất" });
  await generateStory(api, story.id);
  await reviewStory(api, story.id);

  const page = await pageAs(browser, api);
  await page.goto(`/parent/studio/${story.id}`);
  await expect(page.getByRole("heading", { name: "Giọng đọc đã sẵn sàng" })).toBeVisible();
  // 1. Sua trang 3 va luu
  const page3 = page.locator("article", { has: page.getByRole("heading", { name: /^Trang 3/ }) });
  const text = await page3.locator("textarea").inputValue();
  await page3.locator("textarea").fill(`${text} Cuối ngày, cả nhà cùng cười vui vẻ.`);
  await page3.getByRole("button", { name: "Lưu trang" }).click();
  await expect(page.getByText("Đã lưu trang 3")).toBeVisible();

  // 2. Khong con san sang: giong doc thieu doan vua sua, gia sach bi khoa
  await expect(page.getByRole("heading", { name: "Giọng đọc chưa đủ" })).toBeVisible();
  await expect(page.getByText(/đã sửa chữ/).first()).toBeVisible();
  const mid = await getStory(api, story.id);
  expect(mid.readiness.ready).toBe(false);

  // 3. Hoan tat lai -> doc lai doan do -> san sang
  await page.getByRole("button", { name: "Hoàn tất" }).click();
  await expect(page.getByRole("heading", { name: "Giọng đọc đã sẵn sàng" })).toBeVisible({ timeout: 90_000 });
  expect((await getStory(api, story.id)).readiness.ready).toBe(true);
});
