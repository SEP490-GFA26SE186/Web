// F-01 Nhan vat gia dinh + chan dung AI (TC-F01-01, TC-F01-04)
import { test, expect, pageAs, forceAiError, resetAiErrors } from "../fixtures.js";
import { freshParent, creditBalance, creditEntries } from "../flows.js";

test.afterEach(resetAiErrors);

test("TC-F01-01 tao nhan vat gia dinh, ve 1 chan dung AI, sua mo ta roi ve lai", async ({ browser }) => {
  const { api } = await freshParent();
  const page = await pageAs(browser, api);
  await page.goto("/parent/family-characters");

  // 1-2. Them nhan vat bang ten + mo ta ngoai hinh (khong tai anh)
  await page.getByRole("button", { name: "Thêm nhân vật" }).click();
  await page.getByPlaceholder("Nhập tên nhân vật").fill("Bà Tư");
  await page.getByPlaceholder(/Mô tả ngoại hình/).fill("Bà ngoại tóc bạc búi cao, đeo kính tròn, mặc áo bà ba màu tím");
  await page.getByRole("dialog").getByRole("button", { name: /Thêm|Lưu/ }).last().click();
  await expect(page.getByText("Đã thêm nhân vật")).toBeVisible();
  const card = page.locator("li", { hasText: "Bà Tư" });
  await expect(card.getByText("Chưa có chân dung AI")).toBeVisible();

  // 3. Tao chan dung AI -> cho ve xong -> co anh
  await card.getByRole("button", { name: /Tạo chân dung AI/ }).click();
  await expect(card.getByRole("img", { name: "Chân dung Bà Tư" })).toBeVisible({ timeout: 60_000 });
  await expect(card.getByText("Tranh trong truyện vẽ theo chân dung này")).toBeVisible();

  // 4. Sua mo ta -> van 1 chan dung, nut doi thanh "Vẽ lại"
  await page.getByRole("button", { name: "Sửa Bà Tư" }).click();
  await page.getByRole("dialog").locator("textarea").fill("Bà ngoại tóc bạc búi cao, đeo kính tròn, mặc áo dài xanh lam");
  await page.getByRole("dialog").getByRole("button", { name: /Lưu/ }).click();
  await expect(page.getByText("Đã lưu nhân vật")).toBeVisible();
  await expect(card.getByRole("button", { name: /Vẽ lại/ })).toBeVisible();
  await expect(card.getByRole("img", { name: "Chân dung Bà Tư" })).toHaveCount(1);
});

test("TC-F01-04 chan dung bi bo loc chan -> bao loi, hoan credit; sua mo ta va ve lai thanh cong", async ({ browser }) => {
  const { api } = await freshParent();
  await api.must("POST", "/characters", { name: "Anh Hai", appearance: "Anh trai 10 tuổi cầm kiếm đồ chơi" });
  const before = await creditBalance(api);

  const page = await pageAs(browser, api);
  await page.goto("/parent/family-characters");
  const card = page.locator("li", { hasText: "Anh Hai" });

  // 1-2. ai/ mock tra SAFETY_BLOCKED cho lan ve chan dung nay
  await forceAiError("/v1/images/portrait", "SAFETY_BLOCKED");
  await card.getByRole("button", { name: /Tạo chân dung AI/ }).click();
  // 3. Thong bao bo loc chan + credit da hoan
  await expect(card.getByText(/Bộ lọc ảnh không nhận mô tả này \(credit đã hoàn\)/)).toBeVisible({ timeout: 60_000 });
  expect(await creditBalance(api)).toBe(before);
  expect((await creditEntries(api)).map((e) => e.entryType)).toContain("credit_release");

  // 4. Sua mo ta, ve lai -> co chan dung
  await page.getByRole("button", { name: "Sửa Anh Hai" }).click();
  await page.getByRole("dialog").locator("textarea").fill("Anh trai 10 tuổi, tóc húi cua, mặc áo thun xanh lá");
  await page.getByRole("dialog").getByRole("button", { name: /Lưu/ }).click();
  await card.getByRole("button", { name: /Tạo chân dung AI|Vẽ lại/ }).click();
  await expect(card.getByRole("img", { name: "Chân dung Anh Hai" })).toBeVisible({ timeout: 60_000 });
});
