// F-07 Dang ky nguoi ban (TC-F07-01, TC-F07-04)
import { test, expect, pageAs, Api, DEMO, uid } from "../fixtures.js";
import { freshParent } from "../flows.js";

async function apply(page, name) {
  await page.goto("/parent/selling");
  await page.getByPlaceholder(/Nhập tên hiển thị trên chợ/).fill(name);
  await page.getByRole("button", { name: "Gửi hồ sơ" }).click();
  await expect(page.getByText("Đã gửi hồ sơ, chuyên gia sẽ duyệt sớm")).toBeVisible();
  await expect(page.getByText(`Hồ sơ “${name}” đang chờ chuyên gia duyệt.`)).toBeVisible();
}

async function decide(browser, name, button) {
  const spec = await pageAs(browser, await Api.login(DEMO.specialist));
  await spec.goto("/specialist/seller-applications");
  const row = spec.locator("li", { hasText: name });
  await row.getByRole("button", { name: button }).click();
  await expect(spec.getByText(button === "Duyệt" ? `Đã duyệt ${name}` : `Đã từ chối ${name}`)).toBeVisible();
  await spec.context().close();
}

test("TC-F07-01 phu huynh dang ky ban (ten shop + tai khoan ngan hang), Specialist duyet", async ({ browser }) => {
  const { api } = await freshParent();
  const name = `Tiệm truyện ${uid("").slice(-4)}`;
  const page = await pageAs(browser, api);
  // 1. Phu huynh nop ho so
  await apply(page, name);
  // 2. Specialist duyet
  await decide(browser, name, "Duyệt");
  // Phu huynh thay da la nguoi ban, nhap tai khoan nhan tien
  await page.reload();
  await expect(page.getByText(`Ba mẹ là người bán: ${name}`)).toBeVisible();
  await page.getByRole("combobox", { name: "Ngân hàng" }).click();
  await page.getByRole("option").first().click();
  await page.getByLabel("Số tài khoản").fill("0123456789");
  await page.getByLabel("Tên chủ tài khoản").fill("NGUYEN VAN A");
  await page.getByRole("button", { name: "Lưu tài khoản" }).click();
  await expect(page.getByText("Đã lưu tài khoản nhận tiền")).toBeVisible();
  const me = await api.must("GET", "/sellers/me");
  expect(me.seller.status).toBe("approved");
});

test("TC-F07-04 Specialist tu choi -> phu huynh thay bi tu choi, sua ten va nop lai", async ({ browser }) => {
  const { api } = await freshParent();
  const name = `Shop bị từ chối ${uid("").slice(-4)}`;
  const page = await pageAs(browser, api);
  await apply(page, name);
  // 1. Specialist tu choi
  await decide(browser, name, "Từ chối");
  // 2. Phu huynh thay ho so chua duoc duyet
  await page.reload();
  await expect(page.getByRole("heading", { name: "Hồ sơ chưa được duyệt — nộp lại" })).toBeVisible();
  // 3. Sua ten, nop lai -> lai cho duyet
  const renamed = `${name} mới`;
  await apply(page, renamed);
  expect((await api.must("GET", "/sellers/me")).seller.status).toBe("pending");
});
