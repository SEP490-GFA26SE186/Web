import api, { getErrorMessage } from "./api";

// Bán truyện (rev8): hồ sơ người bán, đăng bán bản sao đã gỡ cá nhân hoá, theo dõi kết quả duyệt.
// Lỗi 422 kèm `errors: [{ path, message }]` (vd. "aliases.{NV1}") để tô đỏ đúng ô.
export class SellingError extends Error {
  constructor(error) {
    super(getErrorMessage(error));
    this.status = error.response?.status;
    this.errors = error.response?.data?.errors ?? [];
  }
}

const call = async (request) => {
  try {
    const { data } = await request;
    return data.data;
  } catch (error) {
    throw new SellingError(error);
  }
};

/** → { seller: { status: pending|approved|rejected|suspended, displayName, … } | null, planCanSell } */
export const getMySeller = () => call(api.get("/sellers/me"));
export const applySeller = (payload) => call(api.post("/sellers/apply", payload));
/** PUT /sellers/me { displayName?, bio?, expertise? } — sửa hồ sơ khi đang chờ duyệt / đã duyệt */
export const updateMySeller = (payload) => call(api.put("/sellers/me", payload));

/** POST /listings/:listingId/versions { description?, priceVnd, aliases } — gửi bản nháp thành phiên bản mới (tên truyện giữ nguyên) */
export const createListingVersion = (listingId, body) => call(api.post(`/listings/${listingId}/versions`, body));

// Bản nháp phiên bản mới: soạn riêng, không đụng truyện của nhà / bản đang bán. Sửa nội dung bằng API editor /stories/:draftId/...
/** → { live: { id, title, description, priceVnd, versionNo, purchaseCount, publishedStoryId }, nextVersionNo, returnedVersion, draft: StoryDetail | null, diff } */
export const getVersionDraft = (listingId) => call(api.get(`/listings/${listingId}/draft`));
/** fromListingId: soạn lại từ bản vừa bị yêu cầu sửa / từ chối */
export const createVersionDraft = (listingId, fromListingId) => call(api.post(`/listings/${listingId}/draft`, fromListingId ? { fromListingId } : {}));
export const discardVersionDraft = (listingId) => call(api.delete(`/listings/${listingId}/draft`));

export const getMyListings = async () => (await call(api.get("/listings/mine"))).listings;

/** { storyId, title, description?, priceVnd (0 hoặc 5.000–500.000, bội số 1.000), aliases?: [{ token, aliasName }] — tuỳ chọn, thiếu = giữ tên gốc } → { listing } */
export const createListing = (payload) => call(api.post("/listings", payload));

/** → { sellerStatus, strikeLimit, activeStrikes, strikes: [{ id, source, reason, issuedAt, expiresAt, revokedAt, active, appeal }] } */
export const getMyStrikes = () => call(api.get("/sellers/me/strikes"));
export const appealStrike = (strikeId, reason) => call(api.post(`/sellers/me/strikes/${strikeId}/appeal`, { reason }));

/** Tạo lại các đoạn giọng đọc lỗi / thiếu của bản đăng bán (truyện của người bán). */
export const retryNarration = (storyId) => call(api.post(`/stories/${storyId}/narration/retry`));
