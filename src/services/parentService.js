import api, { getErrorMessage } from "./api";

const call = async (request) => {
  try {
    const { data } = await request;
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error), { cause: error });
  }
};

/**
 * GET /subscriptions/me → { tier: free|family, familyUnlockedAt, creditBalance,
 * limits{ maxChildren, maxCharacters, canSell }, usage{ childrenCount, charactersCount } }.
 * Tài khoản Gia đình = đã mua ít nhất một gói credit có phí (mở vĩnh viễn).
 */
export const getSubscription = async () => (await call(api.get("/subscriptions/me"))).data;

/** GET /subscriptions/me/credit-history?page&limit → { entries[{ id, createdAt, entryType, amount, balanceAfter, context }], pagination } */
export const getCreditHistory = async (params) => (await call(api.get("/subscriptions/me/credit-history", { params }))).data;

/**
 * Truyện riêng đã tạo xong nhưng ba mẹ chưa xem lại (stories.status = ready, reviewed_at = null).
 * Bắt buộc xem lại trước khi đưa lên giá sách của bé.
 * Mỗi truyện: { id, title, topic{ title, competency }, mode: "ai"|"manual", length, pageCount, checkpointCount, … }
 */
export const getPendingDrafts = async () =>
  (await call(api.get("/stories", { params: { status: "ready", reviewed: "false", limit: 20 } }))).data;
