// Kich ban luong chinh (Demo Scenarios): TC-WF01-E2E, TC-WF02-E2E, TC-WF03-E2E — lam het tren UI.
import { test, expect, pageAs, Api, DEMO, uid, waitFor } from "../fixtures.js";
import { freshParent, readyStory, approvedSeller, getStory, releaseEarningsAsIfDaysLater, bankSavedYesterday } from "../flows.js";

test.describe.configure({ timeout: 300_000 });

test("TC-WF01-E2E DS-01a: ke chuyen nha minh -> AI viet -> tranh -> hoan tat -> gia sach", async ({ browser }) => {
  const { api, character } = await freshParent({ childName: "Bin" });
  const page = await pageAs(browser, api);
  const title = `Bin và bạn mới ${uid("").slice(-4)}`;

  // Tao truyen "Ke chuyen nha minh", bat tranh AI
  await page.goto("/parent/studio/new");
  await page.getByRole("button", { name: "Kể chuyện nhà mình" }).click();
  await page.getByPlaceholder(/Kể lại chuyện đã xảy ra/).fill("Sáng nay bé gặp bạn mới ở lớp nhưng ngại không dám rủ bạn chơi, về nhà bé buồn và kể với mẹ.");
  await page.getByRole("checkbox", { name: `Chọn ${character.name}` }).click();
  await page.getByRole("radio", { name: /^Ngắn/ }).click();
  await page.getByPlaceholder("Nhập tên truyện").fill(title);
  await page.getByRole("switch", { name: "Tranh minh họa bằng AI" }).click();
  await page.getByRole("button", { name: "Xem bé sẽ tập gì" }).click();
  await expect(page.getByRole("heading", { name: "Ba mẹ xem lại trước khi tạo truyện" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Tạo truyện", exact: true }).click();
  await page.waitForURL(/\/parent\/studio\/[0-9a-f-]{36}$/);
  const storyId = page.url().split("/").pop();

  // AI viet xong + ve xong tranh cac canh
  await expect(page.getByRole("heading", { name: /^Trang 1/ })).toBeVisible({ timeout: 90_000 });
  const s = await waitFor(async () => {
    const x = await getStory(api, storyId);
    return x.scenes?.length && x.scenes.every((sc) => sc.imageStatus === "ready") ? x : null;
  }, { timeout: 90_000, message: "ve xong tranh" });
  await page.reload();
  for (const sc of s.scenes) await expect(page.getByRole("img", { name: `Tranh cảnh ${sc.sceneOrder}` })).toBeVisible();

  // Hoan tat -> giong doc -> dua len gia sach cua Bin
  await page.getByRole("button", { name: "Hoàn tất" }).click();
  await expect(page.getByRole("heading", { name: "Giọng đọc đã sẵn sàng" })).toBeVisible({ timeout: 120_000 });
  const shelf = page.locator("div.card", { has: page.getByRole("heading", { name: "Tủ sách của bé" }) });
  await shelf.getByRole("button", { name: "Thêm vào tủ" }).click();
  await expect(page.getByText("Đã đưa vào tủ sách của Bin")).toBeVisible();
  expect((await getStory(api, storyId)).readiness.ready).toBe(true);
});

test("TC-WF02-E2E DS-02a: dang ban voi ten chung -> Specialist xem het trang + checklist -> xuat ban", async ({ browser }) => {
  const seller = await freshParent({ prefix: "nb", childName: "Bin" });
  const story = await readyStory(seller.api, seller.character, { title: "Bin tập chia sẻ" });
  await approvedSeller(seller.api);
  const title = `Bạn nhỏ tập chia sẻ ${uid("").slice(-4)}`;

  // Nguoi ban gui ban sao go ten that
  const sp = await pageAs(browser, seller.api);
  await sp.goto(`/parent/studio/${story.id}`);
  await sp.getByRole("link", { name: "Đăng bán truyện này" }).click();
  await sp.getByPlaceholder("Nhập tên truyện khi đăng bán").fill(title);
  await sp.getByLabel(`Tên chung cho ${seller.character.name}`).fill("Bé Mây");
  await sp.getByPlaceholder("Nhập giá bán (đồng)").fill("50000");
  await sp.getByRole("button", { name: "Gửi chuyên gia duyệt" }).click();
  await expect(sp.getByText("Đã gửi truyện cho chuyên gia duyệt")).toBeVisible();

  // Specialist: cho giong doc ban sao xong, nhan bai, xem het trang, du checklist, duyet
  const specApi = await Api.login(DEMO.specialist);
  const item = await waitFor(async () => {
    const { queue } = await specApi.must("GET", "/moderation/submissions");
    const it = queue.find((q) => q.title === title);
    return it?.narration?.complete ? it : null;
  }, { message: "bai vao hang cho" });
  const spec = await pageAs(browser, specApi);
  await spec.goto(`/specialist/workspace/${item.reviewId}`);
  await spec.getByRole("button", { name: "Nhận bài để duyệt" }).click();
  await expect(spec.getByText(/Bạn đang giữ bài đến/)).toBeVisible();
  // Ban sao khong con ten that cua be
  await expect(spec.getByText(/Bé Mây/).first()).toBeVisible();
  await expect(spec.locator("main").getByText(seller.character.name, { exact: true })).toHaveCount(0);
  const marks = spec.getByRole("button", { name: "Đánh dấu đã xem" });
  const total = await marks.count();
  for (let i = 0; i < total; i++) {
    await marks.first().click();
    await expect(spec.getByText(new RegExp(`Đã xem ${i + 1}/${total} trang`))).toBeVisible();
  }
  for (const box of await spec.getByRole("checkbox").all()) if (!(await box.isDisabled())) await box.check();
  await spec.getByRole("button", { name: "Duyệt & xuất bản" }).click();
  await expect(spec.getByText("Đã lưu quyết định")).toBeVisible();

  // Truyen len Cho truyen
  const buyer = await freshParent({ plan: false, prefix: "mua" });
  const bp = await pageAs(browser, buyer.api);
  await bp.goto("/parent/marketplace");
  await bp.getByPlaceholder(/Tìm theo tên truyện/).fill(title);
  await expect(bp.getByText(title)).toBeVisible();
});

test("TC-WF03-E2E DS-03a: mua bang VietQR -> thu vien -> nguoi ban rut tien -> Admin danh dau da chuyen", async ({ browser }) => {
  // Truyen dang ban 70.000d
  const { publishedListing } = await import("../flows.js");
  const { seller, listing } = await publishedListing({ priceVnd: 70000 });

  // Nguoi mua: Mua -> payOS (gia lap) -> Thanh toan -> ve app -> Tu sach
  const buyer = await freshParent({ plan: false, prefix: "mua", childName: "Bin" });
  const bp = await pageAs(browser, buyer.api);
  await bp.goto(`/parent/marketplace/${listing.id}`);
  await bp.getByRole("button", { name: "Mua 70.000đ" }).click();
  await bp.waitForURL(/localhost:3199\/checkout\//);
  await bp.getByRole("button", { name: "Thanh toán", exact: true }).click();
  await expect(bp.getByText("Mua truyện thành công")).toBeVisible();
  await bp.getByRole("link", { name: "Đưa vào tủ sách cho bé" }).click();
  await bp.getByRole("button", { name: "Thêm vào tủ" }).first().click();
  await expect(bp.getByText("Đã đưa vào tủ sách của Bin")).toBeVisible();
  await bp.goto("/parent/library");
  await expect(bp.getByText(listing.title).first()).toBeVisible();

  // Het thoi gian giu doanh thu (3 ngay) + tai khoan ngan hang luu tu hom qua
  releaseEarningsAsIfDaysLater(4);
  bankSavedYesterday(seller.api.user.id);

  // Nguoi ban rut 50.000d
  const sp = await pageAs(browser, seller.api);
  await sp.goto("/parent/selling");
  await sp.getByLabel(/Số tiền rút/).fill("50000");
  await sp.getByRole("button", { name: "Rút tiền" }).click();
  await expect(sp.getByText("Đã gửi yêu cầu rút tiền")).toBeVisible();

  // Admin chuyen tay, bam Da chuyen khoan
  const admin = await pageAs(browser, await Api.login(DEMO.admin));
  await admin.goto("/admin/withdrawals");
  const row = admin.locator("li").filter({ hasText: seller.api.email });
  await row.getByLabel(/Mã giao dịch/).fill("FT26340999999");
  admin.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Đã chuyển khoản" }).click();
  await expect(admin.getByText("Đã ghi nhận chuyển khoản")).toBeVisible();

  await sp.reload();
  await expect(sp.getByText("Đã chuyển").first()).toBeVisible();
});
