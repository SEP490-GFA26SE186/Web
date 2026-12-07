// F-03 AI viet truyen (TC-F03-01, TC-F03-04)
import { test, expect, pageAs, forceAiError, resetAiErrors } from "../fixtures.js";
import { freshParent, createTopicStory, creditBalance, creditEntries } from "../flows.js";

test.afterEach(resetAiErrors);

test("TC-F03-01 truyen Nhap -> Cho AI viet -> man trang thai -> co ban nhap; lich su credit tru dung", async ({ browser }) => {
  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character, { title: "Truyện chờ AI viết", length: "short" });
  const before = await creditBalance(api);

  const page = await pageAs(browser, api);
  await page.goto(`/parent/studio/${story.id}`);
  // 1-2. Truyen dang cho AI viet -> bam nut
  await expect(page.getByRole("heading", { name: "Truyện đang chờ AI viết" })).toBeVisible();
  await page.getByRole("button", { name: /Cho AI viết truyện/ }).click();
  // 3. Cho xong: hien cac trang AI viet + thanh Hoan tat
  await expect(page.getByRole("heading", { name: /^Trang 1/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("AI viết").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Hoàn tất" })).toBeVisible();

  // 4. Lich su credit: giu roi tieu 1 credit (truyen ngan)
  expect(await creditBalance(api)).toBe(before - 1);
  await page.goto("/parent/billing");
  await expect(page.getByText("Truyện chờ AI viết").first()).toBeVisible();
  const types = (await creditEntries(api)).map((e) => e.entryType);
  expect(types).toContain("credit_hold");
});

test("TC-F03-04 AI viet loi -> hoan credit, truyen ve Nhap, bam viet lai thanh cong", async ({ browser }) => {
  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character, { title: "Truyện AI lỗi", length: "short" });
  const before = await creditBalance(api);

  // Provider loi o moi lan thu (worker thu lai toi da 3 lan)
  await forceAiError("/v1/story/generate", "PROVIDER_ERROR", 5);
  const page = await pageAs(browser, api);
  await page.goto(`/parent/studio/${story.id}`);
  await page.getByRole("button", { name: /Cho AI viết truyện/ }).click();

  // 2. Man trang thai bao loi
  await expect(page.getByRole("heading", { name: "AI chưa viết được truyện" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText(/Credit của lần này đã được hoàn lại/)).toBeVisible();
  // 3. Credit duoc tra lai
  expect(await creditBalance(api)).toBe(before);
  expect((await creditEntries(api)).map((e) => e.entryType)).toContain("credit_release");

  // 4. Viet lai -> thanh cong
  await resetAiErrors();
  await page.getByRole("button", { name: /Cho AI viết lại/ }).click();
  await expect(page.getByRole("heading", { name: /^Trang 1/ })).toBeVisible({ timeout: 60_000 });
  expect(await creditBalance(api)).toBe(before - 1);
});
