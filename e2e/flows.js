// Dung dieu kien truoc bang API BE (khong qua UI) de moi kich ban E2E chi lam tren UI dung phan no kiem.
import { execFileSync } from "node:child_process";
import { Api, DEMO, uid, waitFor } from "./fixtures.js";
import { E2E, beEnv, payosUrl } from "./stack/config.mjs";

/** Mua goi credit qua payOS gia (checkout + webhook PAID co chu ky), tra don. Lan dau -> tai khoan Gia dinh. */
export async function buyPlan(api, code = "CREDIT_20") {
  const { plans } = await api.must("GET", "/plans");
  const plan = plans.find((p) => p.code === code);
  const { order } = await api.must("POST", "/payments/plans/checkout", { planId: plan.id });
  const res = await fetch(`${payosUrl}/__e2e/webhook/${order.payosOrderCode}`, { method: "POST" });
  if (!res.ok) throw new Error(`webhook payOS gia: ${res.status}`);
  return order;
}

/**
 * Phu huynh moi: mua Goi 20 credit (3 qua dang ky + 20 = 23 credit, tai khoan Gia dinh -> duoc ban), mot be + nhan vat
 * dai dien cua be. opts.plan=false -> tai khoan Mien phi (3 credit qua dang ky). Tra { api, child, character }.
 */
export async function freshParent({ plan = true, childName = "Na", prefix = "ph" } = {}) {
  const api = await Api.registerParent(prefix);
  if (plan) await buyPlan(api);
  const { child } = await api.must("POST", "/children", { name: childName, birthDate: "2020-05-01" });
  const { character } = await api.must("POST", "/characters", {
    name: childName,
    appearance: "Bé gái 6 tuổi, tóc ngắn ngang vai, mặc váy vàng có túi hình con mèo",
    childId: child.id,
  });
  return { api, child, character };
}

export async function firstTopic(api) {
  const topics = await api.must("GET", "/topics");
  return topics[0];
}

/** Tao truyen chuyen mau (chua cho AI viet). */
export async function createTopicStory(api, character, { title = `Truyện ${uid("t")}`, length = "short", useTts = true, useAiImage = false } = {}) {
  const topic = await firstTopic(api);
  const { story } = await api.must("POST", "/stories", {
    entry: "topic",
    topicId: topic.id,
    length,
    title,
    characters: [{ characterId: character.id, isMain: true }],
    useTts,
    useAiImage,
  });
  return story;
}

export const getStory = async (api, id) => (await api.must("GET", `/stories/${id}`)).story;

/** Cho AI viet xong (truyen ra khoi trang thai generating). */
export async function generateStory(api, storyId) {
  await api.must("POST", `/stories/${storyId}/generate`);
  return waitFor(
    async () => {
      const s = await getStory(api, storyId);
      return s.status !== "generating" && s.pages.every((p) => p.contentText) ? s : null;
    },
    { message: "AI viet xong truyen" },
  );
}

/** Hoan tat truyen + cho giong doc xong -> "san sang cho tre". */
export async function reviewStory(api, storyId) {
  await api.must("POST", `/stories/${storyId}/review`);
  return waitFor(async () => {
    const s = await getStory(api, storyId);
    return s.readiness?.ready ? s : null;
  }, { message: "giong doc xong / truyen san sang" });
}

/** Truyen AI da hoan tat, san sang cho tre. */
export async function readyStory(api, character, opts) {
  const story = await createTopicStory(api, character, opts);
  await generateStory(api, story.id);
  return reviewStory(api, story.id);
}

/** Phu huynh -> nguoi ban da duoc Specialist duyet (kem tai khoan ngan hang). */
export async function approvedSeller(api, displayName = `Shop ${uid("s")}`) {
  await api.must("POST", "/sellers/apply", { displayName });
  const spec = await Api.login(DEMO.specialist);
  await spec.must("POST", `/moderation/sellers/${api.user.id}/decision`, { approve: true });
  await api.must("PUT", "/sellers/me/bank", { bankBin: "970422", bankName: "MB Bank", accountNumber: "0123456789", accountHolder: "NGUYEN VAN A" });
  return spec;
}

/** Gui dang ban mot truyen (doi ten nhan vat thanh `alias`). */
export async function submitListing(api, story, { title = `Truyện bán ${uid("l")}`, priceVnd = 70000, alias = "Bé Mây" } = {}) {
  const { listing } = await api.must("POST", "/listings", {
    storyId: story.id,
    title,
    priceVnd,
    aliases: story.characters.map((c) => ({ token: c.token, aliasName: alias })),
  });
  return listing;
}

/** Specialist nhan, xem het trang, duyet -> listing published. */
export async function approveListing(listingId, decision = "approved", comment) {
  const spec = await Api.login(DEMO.specialist);
  const item = await waitFor(async () => {
    const { queue } = await spec.must("GET", "/moderation/submissions");
    const it = queue.find((q) => q.listingId === listingId);
    return it && it.narration?.complete !== false ? it : null;
  }, { message: "bai vao hang cho + giong doc xong" });
  await spec.must("POST", `/moderation/submissions/${item.reviewId}/claim`);
  const detail = await spec.must("GET", `/moderation/submissions/${item.reviewId}`);
  const pages = detail.pages ?? detail.review?.pages ?? detail.story?.pages ?? [];
  for (const p of pages) await spec.must("POST", `/moderation/submissions/${item.reviewId}/pages/${p.id}/view`, {});
  await spec.must("POST", `/moderation/submissions/${item.reviewId}/decision`, { decision, ...(comment && { comment }) });
  return item.reviewId;
}

/** Nguoi ban co mot truyen dang ban (published). Tra { seller, story, listing }. */
export async function publishedListing({ priceVnd = 70000, title } = {}) {
  const seller = await freshParent({ prefix: "nb", childName: "Su" });
  const story = await readyStory(seller.api, seller.character);
  await approvedSeller(seller.api);
  const listing = await submitListing(seller.api, story, { priceVnd, ...(title && { title }) });
  await approveListing(listing.id);
  return { seller, story, listing };
}

/** Mua truyen qua payOS gia bang API (cho buoc chuan bi, vd co doanh thu de rut). */
export async function buyListing(api, listingId) {
  const res = await api.must("POST", "/market/checkout", { listingId });
  if (res.order?.payosOrderCode && res.checkoutUrl) {
    const r = await fetch(`${payosUrl}/__e2e/webhook/${res.order.payosOrderCode}`, { method: "POST" });
    if (!r.ok) throw new Error(`webhook payOS gia: ${r.status}`);
  }
  return res.order;
}

/**
 * Chay cron mo khoa doanh thu cua BE nhu thoi diem `days` ngay sau (doanh thu giu 3 ngay).
 * Goi dung ham releaseDueEarnings cua BE voi `now` lui ve tuong lai; khong sua so cai.
 */
export function releaseEarningsAsIfDaysLater(days = 4) {
  const code = `
    import('./src/config/index.js').then(async ({ prisma }) => {
      const { releaseDueEarnings } = await import('./src/modules/wallets/earningLedger.js');
      const n = await releaseDueEarnings(prisma, new Date(Date.now() + ${Number(days)} * 86400000));
      console.log('released', n);
      await prisma.$disconnect();
    });`;
  return execFileSync("node", ["-e", code], { cwd: E2E.beApiDir, env: beEnv(), encoding: "utf8" });
}

/** So credit hien tai cua phu huynh. */
export const creditBalance = async (api) => (await api.must("GET", "/auth/me")).user.wallet.creditBalance;

/** Lich su credit (moi nhat truoc): [{ entryType, amount, balanceAfter, context }]. */
export const creditEntries = async (api) => (await api.must("GET", "/subscriptions/me/credit-history?limit=50")).entries;

/**
 * Coi nhu tai khoan ngan hang da luu tu hom qua (BE chan rut tien 24 gio sau khi luu / doi tai khoan).
 * Chi sua moc thoi gian cua seller_profiles trong DB E2E, khong dung toi so cai.
 */
export function bankSavedYesterday(userId) {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Error("userId khong hop le");
  const sql = `UPDATE seller_profiles SET bank_updated_at = now() - interval '25 hours' WHERE user_id = '${userId}';`;
  execFileSync("npx", ["prisma", "db", "execute", "--stdin", "--url", E2E.databaseUrl], {
    cwd: E2E.beApiDir,
    env: beEnv(),
    input: sql,
    shell: process.platform === "win32",
  });
}
