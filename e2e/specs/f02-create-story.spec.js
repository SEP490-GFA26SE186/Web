// F-02 Tao truyen: "Ke chuyen nha minh" va "Chuyen mau" (TC-F02-01, TC-F02-04)
import { test, expect, pageAs } from "../fixtures.js";
import { freshParent, getStory } from "../flows.js";
import { nextStep, pickCharacter } from "../ui.js";

const SITUATION = "Chiều nay ở lớp, bạn Tùng giành chiếc xe đồ chơi bé đang chơi, bé tức quá nên đẩy bạn ngã rồi khóc to.";

test("TC-F02-01 ke chuyen nha minh: phan tich loi ke, xac nhan 1-2 ky nang con, tao truyen", async ({ browser }) => {
  const { api, character } = await freshParent({ childName: "Bin" });
  const page = await pageAs(browser, api);
  await page.goto("/parent/studio/new");

  // 1. Chon "Ke chuyen nha minh"
  await page.getByRole("button", { name: "Kể chuyện nhà mình" }).click();
  // 2. Wizard: loi ke -> nhan vat -> do dai -> ten truyen, bam phan tich
  await page.getByPlaceholder(/Kể lại chuyện đã xảy ra/).fill(SITUATION);
  await nextStep(page, "Nhân vật");
  await pickCharacter(page, character.name);
  await nextStep(page, "Độ dài");
  await nextStep(page, "Tên & giọng đọc");
  await page.getByPlaceholder("Nhập tên truyện").fill("Bin và chiếc xe đồ chơi");
  await page.getByRole("button", { name: "Xem bé sẽ tập gì" }).click();

  // 3. Man xac nhan: tom tat + 1-2 ky nang con
  await expect(page.getByRole("heading", { name: "Ba mẹ xem lại trước khi tạo truyện" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(`${character.name} sẽ tập:`)).toBeVisible();
  const skills = page.locator("dd ul > li");
  const n = await skills.count();
  expect(n).toBeGreaterThanOrEqual(1);
  expect(n).toBeLessThanOrEqual(2);

  // 4. Tao truyen -> mo trinh sua truyen, AI dang viet / da viet
  await page.getByRole("button", { name: "Tạo truyện", exact: true }).click();
  await page.waitForURL(/\/parent\/studio\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Bin và chiếc xe đồ chơi" })).toBeVisible();
  await expect(page.getByText("Kể chuyện nhà mình", { exact: false }).first()).toBeVisible();

  const storyId = page.url().split("/").pop();
  const story = await getStory(api, storyId);
  expect(story.entry).toBe("family");
  expect(story.topicId).toBeNull();
  expect(story.subSkills.length).toBe(n);
  expect(story.momentSummary).toBeTruthy();
});

test("TC-F02-04 chuyen mau: chon chu de, do dai Vua, nhan vat -> tao & cho AI viet", async ({ browser }) => {
  const { api, character } = await freshParent();
  const topics = await api.must("GET", "/topics");
  const page = await pageAs(browser, api);
  await page.goto("/parent/studio/new");

  await page.getByRole("button", { name: "Chuyện mẫu" }).click();
  // Chon chuyen mau dau tien trong danh sach
  await page.getByRole("radio", { name: `Chuyện mẫu: ${topics[0].title}` }).click();
  await nextStep(page, "Nhân vật");
  await pickCharacter(page, character.name);
  await nextStep(page, "Độ dài");
  await page.getByRole("radio", { name: /^Vừa/ }).click();
  await expect(page.getByRole("radio", { name: /^Vừa/ })).toBeChecked();
  await nextStep(page, "Tên & giọng đọc");
  await page.getByPlaceholder("Nhập tên truyện").fill("Truyện chuyện mẫu E2E");
  await nextStep(page, "Xem lại & tạo");
  await page.getByRole("button", { name: "Tạo & cho AI viết" }).click();

  await page.waitForURL(/\/parent\/studio\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Truyện chuyện mẫu E2E" })).toBeVisible();
  await expect(page.getByText(`Chuyện mẫu: ${topics[0].title}`)).toBeVisible();
  const story = await getStory(api, page.url().split("/").pop());
  expect(story.entry).toBe("topic");
  expect(story.length).toBe("medium");
  expect(story.topicId).toBe(topics[0].id);
});
