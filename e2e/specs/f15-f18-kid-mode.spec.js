// F-15 → F-18 Kid Mode va bao cao EQ tren WEB (/kid/*): TC-F15-09, TC-F16-08, TC-F16-09, TC-F17-08, TC-F18-08, TC-WF04-WEB.
// App mobile co ca test rieng (TC-F15-01, TC-F16-01...), khong nam trong bo nay.
import { test, expect, pageAs, KID_PIN } from "../fixtures.js";
import { freshParent, readyStory, getStory } from "../flows.js";
import { readStory, typePin } from "../ui.js";

test.describe.configure({ timeout: 180_000 });

/** Truyen co diem dung duoc chon lai khi sai (cam xuc / goc nhin). */
const hasRetryQuestion = async (api, id) => (await getStory(api, id)).checkpoints.some((c) => c.type.startsWith("emotion") || c.type === "perspective");

/** Phu huynh co mot truyen san sang; pin / shelf tuy kich ban. */
async function family({ pin = true, shelf = true, childName = "Bin", retryQuestion = false } = {}) {
  const { api, child, character } = await freshParent({ childName });
  let ready = await readyStory(api, character, { title: "Bin và bạn mới" });
  // BE xep mau cau hoi ngau nhien: co truyen chi toan "giai quyet van de" (khong chon lai). Can cau duoc chon lai thi tao truyen khac.
  for (let i = 0; retryQuestion && i < 8 && !(await hasRetryQuestion(api, ready.id)); i++) {
    ready = await readyStory(api, character, { title: `Bin và bạn mới ${i + 2}` });
  }
  if (pin) await api.must("POST", "/auth/kid-pin/set", { pin: KID_PIN });
  if (shelf) await api.must("POST", "/bookshelf", { childId: child.id, storyId: ready.id });
  return { api, child, story: await getStory(api, ready.id) };
}

async function enterKidMode(page) {
  await page.goto("/parent/children");
  await page.getByRole("button", { name: "Vào Kid Mode" }).click();
  await page.waitForURL(/\/kid\/bookshelf$/);
}

test("TC-F15-09 Web: chua co PIN thi khong vao duoc; dat PIN -> vao Kid Mode, thay truyen tren tu sach cua be", async ({ browser }) => {
  const { api, story } = await family({ pin: false });
  const page = await pageAs(browser, api);
  await page.goto("/parent/children");
  // 1. Chua dat PIN -> bao dat PIN truoc, khong roi trang
  await page.getByRole("button", { name: "Vào Kid Mode" }).click();
  await expect(page.getByText(/Ba mẹ cần đặt mã PIN/)).toBeVisible();
  await expect(page).toHaveURL(/\/parent\/children/);
  // 2. Dat PIN
  await page.getByRole("button", { name: "Đặt PIN" }).click();
  await page.getByLabel("Mã PIN mới (4–6 số)", { exact: true }).fill(KID_PIN);
  await page.getByLabel("Nhập lại mã PIN mới").fill(KID_PIN);
  await page.getByRole("button", { name: "Lưu mã PIN" }).click();
  await expect(page.getByText(/Đã đặt mã PIN thoát Kid Mode/)).toBeVisible();
  // 3. Vao Kid Mode -> tu sach cua be co truyen ba me da dua len
  await page.getByRole("button", { name: "Vào Kid Mode" }).click();
  await page.waitForURL(/\/kid\/bookshelf$/);
  await expect(page.getByRole("heading", { name: /Tủ sách của Bin/ })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(story.title) })).toBeVisible();
});

test("TC-F16-08 Web: be doc truyen, chon sai lan dau duoc goi y va chon lai, doc het truyen", async ({ browser }) => {
  const { api, story } = await family({ retryQuestion: true });
  const page = await pageAs(browser, api);
  await enterKidMode(page);
  await page.getByRole("link", { name: new RegExp(story.title) }).click();
  await expect(page.getByText("Bin đang đọc")).toBeVisible();
  // Trang co giong doc
  await expect(page.getByRole("button", { name: "Nghe lại trang này" })).toBeVisible();
  const answered = await readStory(page, story, { wrongFirstOnce: true });
  expect(answered).toBe(story.checkpoints.length);
  // Man hoan thanh -> ve tu sach, truyen duoc danh dau da doc xong
  await expect(page.getByText("Bin đã đọc xong truyện rồi!")).toBeVisible();
  await page.getByRole("button", { name: "Về Tủ Sách" }).click();
  await expect(page.getByText(/Đã đọc xong/)).toBeVisible();
});

test("TC-F16-09 Web: be roi truyen giua chung, mo lai thi doc tiep o trang dang do", async ({ browser }) => {
  const { api, story } = await family();
  const page = await pageAs(browser, api);
  await enterKidMode(page);
  await page.getByRole("link", { name: new RegExp(story.title) }).click();
  const total = story.pages.length;
  await readStory(page, story, { to: 3 }); // dang o trang 4
  await expect(page.getByText(`Trang 4/${total}`, { exact: true })).toBeVisible();
  // Roi man doc, quay lai tu sach
  await page.waitForTimeout(500);
  await page.getByRole("link", { name: "Về tủ sách" }).click();
  await expect(page.getByText(`Đang đọc trang 4/${total}`)).toBeVisible();
  await page.getByRole("link", { name: new RegExp(story.title) }).click();
  await expect(page.getByText(`Trang 4/${total}`, { exact: true })).toBeVisible();
});

test("TC-F17-08 Web: PIN sai -> bao so lan con lai; be khong vao duoc trang ba me; PIN dung -> thoat Kid Mode", async ({ browser }) => {
  const { api } = await family({ shelf: false });
  const page = await pageAs(browser, api);
  await enterKidMode(page);
  await expect(page.getByText("Tủ sách còn trống")).toBeVisible();
  // 1. PIN sai
  await page.getByRole("button", { name: "Bố Mẹ" }).click();
  await typePin(page, "9999");
  await expect(page.getByRole("dialog").getByText(/[Cc]òn 4 lần/)).toBeVisible();
  // 2. Go thang dia chi trang ba me van bi giu trong Kid Mode
  await page.goto("/parent/billing");
  await expect(page).toHaveURL(/\/kid/);
  // 3. PIN dung -> ve trang ba me
  await page.getByRole("button", { name: "Bố Mẹ" }).click();
  await typePin(page, KID_PIN);
  await page.waitForURL(/\/parent\/?$/);
});

test("TC-F18-08 Web: be chua doc thi bao cao EQ trong; duoi 3 cau thi chua xep muc, xem duoc bang chung", async ({ browser }) => {
  const { api, child, story } = await family({ retryQuestion: true });
  const page = await pageAs(browser, api);
  // 1. Chua co luot doc
  await page.goto("/parent/eq-journey");
  await expect(page.getByText("Chưa có dữ liệu để vẽ biểu đồ")).toBeVisible();
  // 2. Be doc xong mot truyen ngan
  await enterKidMode(page);
  await page.getByRole("link", { name: new RegExp(story.title) }).click();
  await readStory(page, story, { wrongFirstOnce: true });
  await page.getByRole("button", { name: "Về Tủ Sách" }).click();
  await page.getByRole("button", { name: "Bố Mẹ" }).click();
  await typePin(page, KID_PIN);
  await page.waitForURL(/\/parent\/?$/);
  // 3. Bao cao: co bang chung cau dau "Can goi y", ky nang duoi 3 cau chua xep muc
  await page.goto("/parent/eq-journey");
  await expect(page.getByRole("heading", { name: "Hành trình cảm xúc của Bin" })).toBeVisible();
  const report = await api.must("GET", `/children/${child.id}/eq-journey`);
  const subs = report.competencies.flatMap((c) => c.subSkills);
  for (const s of subs.filter((x) => x.items < report.settings.minItems)) expect(s.level).toBeNull();
  expect(report.evidence.length).toBeGreaterThan(0);
  await page.locator("button:enabled", { hasText: "Xem bằng chứng" }).first().click();
  await expect(page.getByRole("dialog").getByText(new RegExp(`Truyện “${story.title}”`)).first()).toBeVisible();
});

test("TC-WF04-WEB DS-04a tren Web: vao Kid Mode -> doc, tra loi -> thoat bang PIN -> bao cao EQ co du lieu", async ({ browser }) => {
  const { api, child, story } = await family({ shelf: false });
  const page = await pageAs(browser, api);
  // Ba me dua truyen len tu sach roi vao Kid Mode
  await page.goto(`/parent/studio/${story.id}`);
  const shelf = page.locator("div.card", { has: page.getByRole("heading", { name: "Tủ sách của bé" }) });
  await shelf.getByRole("button", { name: "Thêm vào tủ" }).click();
  await expect(page.getByText("Đã đưa vào tủ sách của Bin")).toBeVisible();
  await enterKidMode(page);
  await page.getByRole("link", { name: new RegExp(story.title) }).click();
  await readStory(page, story);
  await page.getByRole("button", { name: "Về Tủ Sách" }).click();
  await page.getByRole("button", { name: "Bố Mẹ" }).click();
  await typePin(page, KID_PIN);
  await page.waitForURL(/\/parent\/?$/);
  // Bao cao EQ ghi nhan dung cac cau duoc cham
  await page.goto("/parent/eq-journey");
  await expect(page.locator("button:enabled", { hasText: "Xem bằng chứng" }).first()).toBeVisible();
  const report = await api.must("GET", `/children/${child.id}/eq-journey`);
  expect(report.evidence.every((e) => e.correctFirstTry)).toBe(true);
  expect(report.conversation[0].storyId).toBe(story.id);
});
