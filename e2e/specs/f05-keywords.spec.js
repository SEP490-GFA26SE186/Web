// F-05 Tu khoa chan / canh bao (TC-F05-01, TC-F05-04)
import { test, expect, pageAs, loginUI, DEMO, Api, uid } from "../fixtures.js";
import { freshParent, createTopicStory, generateStory } from "../flows.js";

// Tu khoa rieng cho moi lan chay (tu khoa ap dung toan nen tang)
const word = () => `danhnhau${uid("").slice(-5)}`;

async function addKeyword(page, keyword, severity) {
  await page.goto("/specialist/keywords");
  await page.getByPlaceholder("Mỗi dòng một từ hoặc cụm từ").fill(keyword);
  await page.getByRole("button", { name: severity }).first().click();
  await page.getByRole("button", { name: /^Thêm/ }).last().click();
  await expect(page.getByText("Đã thêm từ khoá")).toBeVisible();
}

test("TC-F05-01 Specialist chan tu khoa -> phu huynh khong luu duoc trang co tu do", async ({ page, browser }) => {
  const kw = word();
  // 1. Specialist them tu khoa muc "Chan han"
  await loginUI(page, DEMO.specialist);
  await addKeyword(page, kw, "Chặn hẳn");
  await expect(page.getByText(kw)).toBeVisible();

  // 2-3. Phu huynh sua trang 1 co tu khoa -> Luu bi tu choi
  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character);
  await generateStory(api, story.id);
  const parent = await pageAs(browser, api);
  await parent.goto(`/parent/studio/${story.id}`);
  const page1 = parent.locator("article", { has: parent.getByRole("heading", { name: /^Trang 1/ }) });
  const text = await page1.locator("textarea").inputValue();
  await page1.locator("textarea").fill(`${text} Hai bạn ${kw} ở sân trường.`);
  await page1.getByRole("button", { name: "Lưu trang" }).click();
  await expect(parent.getByText(new RegExp(kw)).last()).toBeVisible();
  await expect(page1.getByText("Chưa lưu")).toBeVisible();
  const saved = (await api.must("GET", `/stories/${story.id}`)).story.pages[0].contentText;
  expect(saved).not.toContain(kw);
});

test("TC-F05-04 tu khoa muc Canh bao -> van luu duoc, hien canh bao", async ({ browser }) => {
  const kw = word();
  const spec = await Api.login(DEMO.specialist);
  const sp = await pageAs(browser, spec);
  await addKeyword(sp, kw, "Cảnh báo");

  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character);
  await generateStory(api, story.id);
  const parent = await pageAs(browser, api);
  await parent.goto(`/parent/studio/${story.id}`);
  const page1 = parent.locator("article", { has: parent.getByRole("heading", { name: /^Trang 1/ }) });
  const text = await page1.locator("textarea").inputValue();
  await page1.locator("textarea").fill(`${text} Bạn nhỏ nói ${kw} rồi xin lỗi.`);
  await page1.getByRole("button", { name: "Lưu trang" }).click();
  await expect(parent.getByText("Đã lưu trang 1")).toBeVisible();
  await expect(page1.getByText(new RegExp(`“${kw}”`))).toBeVisible();
  const saved = (await api.must("GET", `/stories/${story.id}`)).story.pages[0].contentText;
  expect(saved).toContain(kw);
});
