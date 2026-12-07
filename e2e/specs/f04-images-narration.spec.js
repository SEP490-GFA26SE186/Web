// F-04 Tranh AI + giong doc (TC-F04-01, TC-F04-04)
import { test, expect, pageAs, waitFor } from "../fixtures.js";
import { freshParent, createTopicStory, generateStory, getStory } from "../flows.js";

const scenesReady = (s) => s.scenes?.length > 0 && s.scenes.every((sc) => sc.imageStatus === "ready");

test("TC-F04-01 ve tranh cac canh, hoan tat de tao giong doc, moi trang co audio", async ({ browser }) => {
  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character, { title: "Truyện có tranh", useAiImage: false });
  await generateStory(api, story.id);

  const page = await pageAs(browser, api);
  await page.goto(`/parent/studio/${story.id}`);
  // 1. Ve tranh cho truyen (chan dung con thieu duoc ve truoc)
  await page.getByRole("button", { name: "Vẽ tranh cho truyện" }).click();
  await expect(page.getByText("Đang vẽ tranh cho truyện")).toBeVisible();
  // 2. Cho chan dung + cac canh xong
  const s = await waitFor(async () => {
    const x = await getStory(api, story.id);
    return scenesReady(x) ? x : null;
  }, { message: "ve xong cac canh" });
  for (const sc of s.scenes) await expect(page.getByRole("img", { name: `Tranh cảnh ${sc.sceneOrder}` })).toBeVisible({ timeout: 30_000 });
  const chars = await api.must("GET", "/characters");
  expect(chars.characters.find((c) => c.id === character.id).portraitStatus).toBe("ready");

  // 3. Hoan tat -> tao giong doc -> san sang
  await page.getByRole("button", { name: "Hoàn tất" }).click();
  await expect(page.getByRole("heading", { name: "Giọng đọc đã sẵn sàng" })).toBeVisible({ timeout: 90_000 });
  // 4. Moi trang deu co giong doc
  const done = await getStory(api, story.id);
  expect(done.narration.complete).toBe(true);
  expect(done.narration.ready).toBe(done.narration.total);
  expect(done.readiness.ready).toBe(true);
});

test("TC-F04-04 ve lai canh 2 roi chon lam anh bia", async ({ browser }) => {
  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character, { title: "Truyện đổi bìa", useAiImage: false });
  await generateStory(api, story.id);
  await api.must("POST", `/stories/${story.id}/images`);
  const s = await waitFor(async () => {
    const x = await getStory(api, story.id);
    return scenesReady(x) ? x : null;
  }, { message: "ve xong cac canh" });
  const scene2 = s.scenes.find((sc) => sc.sceneOrder === 2);
  const oldKey = scene2.imageUrl;

  const page = await pageAs(browser, api);
  await page.goto(`/parent/studio/${story.id}`);
  // 1-2. Ve lai canh 2
  const fig = page.locator("figure", { hasText: "Tranh cảnh 2" });
  await fig.getByRole("button", { name: /Vẽ lại cảnh/ }).click();
  await expect(page.getByText("Đang vẽ lại cảnh")).toBeVisible();
  const redrawn = await waitFor(async () => {
    const x = (await getStory(api, story.id)).scenes.find((sc) => sc.id === scene2.id);
    return x.imageStatus === "ready" && x.imageUrl !== oldKey ? x : null;
  }, { message: "ve lai canh 2" });
  expect(redrawn.imageUrl).toBeTruthy();

  // 3. Dung canh 2 lam bia
  await page.reload();
  await page.getByRole("button", { name: "Dùng tranh cảnh 2 làm bìa" }).click();
  await expect(page.getByText("Đã đổi ảnh bìa")).toBeVisible();
  await expect(page.getByRole("button", { name: "Dùng tranh cảnh 2 làm bìa" })).toHaveAttribute("aria-pressed", "true");
  expect((await getStory(api, story.id)).coverSceneId).toBe(scene2.id);
});
