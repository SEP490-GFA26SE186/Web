// F-03 "Nho AI sua trang nay" (TC-F03-11, TC-F03-12, TC-F03-13)
import { test, expect, pageAs } from "../fixtures.js";
import { freshParent, createTopicStory, generateStory, getStory, creditBalance } from "../flows.js";

async function open(browser) {
  const { api, character } = await freshParent();
  const story = await createTopicStory(api, character, { title: "Truyện nhờ AI sửa" });
  await generateStory(api, story.id);
  const page = await pageAs(browser, api);
  await page.goto(`/parent/studio/${story.id}`);
  const p1 = page.locator("article", { has: page.getByRole("heading", { name: /^Trang 1/ }) });
  await p1.getByRole("button", { name: "Nhờ AI sửa trang này" }).click();
  await expect(p1.getByText(/Còn 5 lượt hôm nay/)).toBeVisible();
  return { api, story, page, p1 };
}

test("TC-F03-11 nho AI sua trang: goi y do vao o soan (chua luu), ba me luu thi truyen moi doi; khong tru credit", async ({ browser }) => {
  const { api, story, page, p1 } = await open(browser);
  const credit = await creditBalance(api);
  const before = (await getStory(api, story.id)).pages[0].contentText;
  // Doi chu tay truoc de thay ro goi y cua AI
  await p1.locator("textarea").first().fill("Một buổi sáng, cả nhà cùng ra vườn.");
  await p1.getByPlaceholder(/VD: cho bé/).fill("thêm chi tiết ngoài sân");
  await p1.getByRole("button", { name: "Viết lại" }).click();
  await expect(page.getByText(/AI đã gợi ý chữ mới/)).toBeVisible({ timeout: 30_000 });
  const suggested = await p1.locator("textarea").first().inputValue();
  expect(suggested).not.toBe("Một buổi sáng, cả nhà cùng ra vườn.");
  await expect(p1.getByText(/Còn 4 lượt hôm nay/)).toBeVisible();
  // Chua luu: BE van giu chu cu
  expect((await getStory(api, story.id)).pages[0].contentText).toBe(before);
  // Chinh them roi luu
  await p1.locator("textarea").first().fill(`${suggested} Cả nhà cùng cười.`);
  await p1.getByRole("button", { name: "Lưu trang" }).click();
  await expect(page.getByText("Đã lưu trang 1")).toBeVisible();
  const saved = (await getStory(api, story.id)).pages[0];
  expect(saved.contentText).toContain("Cả nhà cùng cười.");
  expect(saved.origin).toBe("ai_edited");
  expect(await creditBalance(api)).toBe(credit);
});

test("TC-F03-12 AI tu choi yeu cau lam lech truyen: hien ly do, chu trang giu nguyen", async ({ browser }) => {
  const { p1 } = await open(browser);
  const before = await p1.locator("textarea").first().inputValue();
  await p1.getByPlaceholder(/VD: cho bé/).fill("__refuse đổi sang chuyện phi hành gia"); // ai/ mock: "__refuse" = tra loi tu choi
  await p1.getByRole("button", { name: "Viết lại" }).click();
  await expect(p1.getByText(/AI chưa sửa theo yêu cầu này/)).toBeVisible({ timeout: 30_000 });
  expect(await p1.locator("textarea").first().inputValue()).toBe(before);
});

test("TC-F03-13 het 5 luot trong ngay -> mua them 5 luot bang 1 credit", async ({ browser }) => {
  const { api, story, page, p1 } = await open(browser);
  const s = await getStory(api, story.id);
  for (let i = 0; i < 5; i++) await api.must("POST", `/stories/${story.id}/pages/${s.pages[0].id}/rewrite`, { instruction: "viết ngắn lại", currentText: s.pages[0].contentText });
  const credit = await creditBalance(api);
  await page.reload();
  await p1.getByRole("button", { name: "Nhờ AI sửa trang này" }).click();
  await expect(p1.getByText("Ba mẹ đã dùng hết lượt nhờ AI sửa hôm nay.")).toBeVisible();
  await p1.getByRole("button", { name: /Mua thêm 5 lượt · 1 credit/ }).click();
  await page.getByRole("button", { name: "Mua lượt", exact: true }).click();
  await expect(page.getByText("Đã mua thêm lượt nhờ AI sửa")).toBeVisible();
  await expect(p1.getByText(/Còn 5 lượt hôm nay/)).toBeVisible();
  expect(await creditBalance(api)).toBe(credit - 1);
});
