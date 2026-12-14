// Thao tac UI dung lai o nhieu kich ban: wizard tao truyen, man sau "Hoan tat", Kid Mode.
import { expect } from "./fixtures.js";

/** Wizard tao truyen: bam nut chuyen buoc "Tiep: <buoc>". */
export const nextStep = (page, label) => page.getByRole("button", { name: `Tiếp: ${label}`, exact: true }).click();

/** Buoc "Nhan vat": nhan vat dai dien cua be dang chon co the da duoc tick san. */
export async function pickCharacter(page, name) {
  const box = page.getByRole("checkbox", { name: `Chọn ${name}` });
  await expect(box).toBeVisible();
  // Cho danh sach tai xong roi moi doc trang thai tick san
  await expect(page.getByText(/^Đã chọn \d+\/\d+$/)).toBeVisible();
  if ((await box.getAttribute("aria-checked")) !== "true") await box.click();
  await expect(box).toBeChecked();
}

/** Trinh sua truyen: bam Hoan tat -> Web ve trang sang tac; mo lai truyen va cho giong doc xong. */
export async function finishStory(page, storyId) {
  await page.getByRole("button", { name: "Hoàn tất" }).click();
  await expect(page.getByText(/Đã hoàn tất/).first()).toBeVisible();
  await page.waitForURL(/\/parent\/studio\/?$/);
  await page.goto(`/parent/studio/${storyId}`);
  await expect(page.getByRole("heading", { name: "Giọng đọc đã sẵn sàng" })).toBeVisible({ timeout: 120_000 });
}

/** Cong ba me: nhap PIN tren ban phim so cua hop thoai. */
export async function typePin(page, pin) {
  const dialog = page.getByRole("dialog");
  for (const d of pin) await dialog.getByRole("button", { name: d, exact: true }).click();
  await dialog.getByRole("button", { name: "Xác nhận" }).click();
}

const EMOTION_LABEL = { happy: "Vui", sad: "Buồn", angry: "Giận", scared: "Sợ", neutral: "Bình thường" };

/**
 * Tra loi diem dung dang hien tren man doc cua be. `cp` = diem dung trong GET /stories/:id cua ba me (co dap an).
 * wrongFirst: chon sai truoc -> phai hien goi y va cho chon lai, roi chon dung. Tra true neu da di qua nhanh chon sai.
 */
export async function answerCheckpoint(page, cp, { wrongFirst = false } = {}) {
  const box = page.locator("section[aria-live=polite]");
  await expect(box).toBeVisible();
  if (cp.type === "reflection") {
    await box.getByRole("button", { name: "Con kể xong rồi" }).click();
    await expect(box.getByRole("button", { name: "Con kể xong rồi" })).toHaveCount(0);
    return false;
  }
  if (cp.type === "problem_solving") {
    await box.getByRole("button", { name: cp.options[0].text, exact: true }).click();
    await expect(box.locator("p.bg-secondary-tint")).toBeVisible();
    return false;
  }
  const isEmotion = cp.type.startsWith("emotion");
  const right = isEmotion ? EMOTION_LABEL[cp.answerEmotion] : cp.options.find((o) => o.isBest ?? o.isCorrect)?.text;
  const wrong = isEmotion ? Object.values(EMOTION_LABEL).find((l) => l !== right) : cp.options.find((o) => o.text !== right).text;
  if (wrongFirst) {
    await box.getByRole("button", { name: wrong, exact: true }).click();
    await expect(box.locator("p.bg-primary-tint")).toBeVisible(); // goi y + chon lai
  }
  await box.getByRole("button", { name: right, exact: true }).click();
  await expect(box.locator("p.bg-secondary-tint")).toBeVisible();
  return wrongFirst;
}

/** Be doc tu trang hien tai toi het truyen, tra loi moi diem dung. Tra so diem dung da tra loi. */
export async function readStory(page, { pages, checkpoints, characters }, { from = 1, to = pages.length, wrongFirstOnce = false } = {}) {
  // API cua ba me tra chu kem token {NVx}; man cua be hien ten that
  const named = JSON.parse(characters.reduce((s, c) => s.replaceAll(c.token, c.name), JSON.stringify(checkpoints)));
  let answered = 0;
  let wrongLeft = wrongFirstOnce;
  for (let order = from; order <= to; order++) {
    await expect(page.getByText(`Trang ${order}/${pages.length}`, { exact: true })).toBeVisible();
    const cp = named.find((c) => c.afterPageId === pages[order - 1].id);
    if (cp) {
      await page.getByRole("button", { name: /Trả lời câu hỏi/ }).click();
      if (await answerCheckpoint(page, cp, { wrongFirst: wrongLeft })) wrongLeft = false;
      answered++;
    }
    await page.getByRole("button", { name: order === pages.length ? /^Hoàn thành/ : /^Trang sau/ }).click();
  }
  expect(wrongLeft, "truyen phai co diem dung cam xuc / goc nhin de chon sai").toBe(false);
  return answered;
}
