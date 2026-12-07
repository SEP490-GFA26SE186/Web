// F-09 Specialist duyet bai dang ban (TC-F09-01, TC-F09-04)
import { test, expect, pageAs, Api, DEMO, waitFor } from "../fixtures.js";
import { freshParent, readyStory, approvedSeller, submitListing } from "../flows.js";

/** Nguoi ban da gui mot bai; tra ca reviewId khi bai vao hang cho va giong doc ban sao xong. */
async function submitted() {
  const seller = await freshParent({ prefix: "nb" });
  const story = await readyStory(seller.api, seller.character);
  await approvedSeller(seller.api);
  const listing = await submitListing(seller.api, story);
  const spec = await Api.login(DEMO.specialist);
  const item = await waitFor(async () => {
    const { queue } = await spec.must("GET", "/moderation/submissions");
    const it = queue.find((q) => q.listingId === listing.id);
    return it?.narration?.complete ? it : null;
  }, { message: "bai vao hang cho" });
  return { seller, listing, reviewId: item.reviewId, spec };
}

async function openAndClaim(page, listing, reviewId) {
  await page.goto("/specialist");
  await page.getByRole("link", { name: new RegExp(listing.title) }).first().click();
  await page.waitForURL(new RegExp(`/specialist/workspace/${reviewId}`));
  await page.getByRole("button", { name: "Nhận bài để duyệt" }).click();
  await expect(page.getByText(/Bạn đang giữ bài đến/)).toBeVisible();
}

test("TC-F09-01 Specialist nhan bai, xem het trang, du checklist roi duyet & xuat ban", async ({ browser }) => {
  const { seller, listing, reviewId, spec } = await submitted();
  const page = await pageAs(browser, spec);
  // 1. Nhan bai tu hang cho
  await openAndClaim(page, listing, reviewId);
  const approve = page.getByRole("button", { name: "Duyệt & xuất bản" });
  await expect(approve).toBeDisabled();

  // 2. Danh dau da xem tung trang
  const marks = page.getByRole("button", { name: "Đánh dấu đã xem" });
  const total = await marks.count();
  for (let i = 0; i < total; i++) {
    await marks.first().click();
    await expect(page.getByText(new RegExp(`Đã xem ${i + 1}/${total} trang`))).toBeVisible();
  }
  // 3. Tick du checklist 7 nguyen tac
  const boxes = page.locator("section, div").filter({ has: page.getByRole("heading", { name: "Checklist 7 nguyên tắc" }) }).last().getByRole("checkbox");
  for (const box of await boxes.all()) await box.check();
  await expect(page.getByText(/Checklist đạt 7\/7/)).toBeVisible();

  // 4. Duyet -> truyen len cho
  await expect(approve).toBeEnabled();
  await approve.click();
  await expect(page.getByText("Đã lưu quyết định")).toBeVisible();
  const { listings } = await seller.api.must("GET", "/listings/mine");
  expect(listings.find((l) => l.id === listing.id).status).toBe("published");
});

test("TC-F09-04 Specialist yeu cau sua kem nhan xet; nguoi ban thay nhan xet", async ({ browser }) => {
  const { seller, listing, reviewId, spec } = await submitted();
  const page = await pageAs(browser, spec);
  await openAndClaim(page, listing, reviewId);
  // 1. Yeu cau sua kem nhan xet chung
  const comment = "Trang 2 nên gọi tên cảm xúc rõ hơn cho bé.";
  await page.getByLabel("Nhận xét chung").fill(comment);
  await page.getByRole("button", { name: "Yêu cầu sửa" }).click();
  await expect(page.getByText("Đã lưu quyết định")).toBeVisible();

  // 2. Nguoi ban thay trang thai "Can sua" + nhan xet
  const sp = await pageAs(browser, seller.api);
  await sp.goto("/parent/selling");
  const row = sp.locator("li", { hasText: listing.title });
  await expect(row.getByText("Cần sửa")).toBeVisible();
  await expect(row.getByText(`Chuyên gia: ${comment}`)).toBeVisible();
});
