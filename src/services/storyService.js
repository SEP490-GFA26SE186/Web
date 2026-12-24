import api, { getErrorMessage } from "./api";

// Truyện riêng của phụ huynh — BE: /api/v1/stories (schema rev8), nhân vật: /api/v1/characters.

/** Lỗi có kèm danh sách `errors` của BE (VD hoàn tất khi còn trang trống: [{ path: "pages.<id>", message }]). */
export class StoryApiError extends Error {
  constructor(error) {
    super(getErrorMessage(error), { cause: error });
    this.status = error.response?.status;
    this.errors = error.response?.data?.errors ?? [];
    // Vi phạm AI (từ khoá chặn): message của BE nói lần thứ mấy / đã bị khoá → hiện kèm từ bị chặn
    this.aiViolation = error.response?.data?.details?.aiViolation ?? null;
    this.serverMessage = error.response?.data?.message ?? null;
  }
}

const call = async (request) => {
  try {
    const { data } = await request;
    return data;
  } catch (error) {
    throw new StoryApiError(error);
  }
};

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));

// ---- Truyện ----

/**
 * GET /stories?status&reviewed&publication&page&limit → { data: story[], pagination, meta: { counts } }
 * publication: public | pending | suspended | private (trạng thái trên Chợ truyện); meta.counts = số truyện mỗi trạng thái.
 */
export const getStories = ({ status, reviewed, publication, page = 1, limit = 20 } = {}) =>
  call(api.get("/stories", { params: clean({ status, reviewed, publication, page, limit }) }));

/** GET /stories/:id → story (chữ dạng token; `characters` là bảng token → tên) */
export const getStory = async (id) => (await call(api.get(`/stories/${id}`))).data.story;

/**
 * POST /stories — ba lối vào:
 * - chuyện mẫu: { entry: "topic", topicId, length, title, characters: [{ characterId, isMain }], useAiImage, useTts } (không gửi situation)
 * - kể chuyện nhà mình: { entry: "family", length, title, situation, characters, analysisToken, scored, useAiImage, useTts }
 * - tự viết: { length: "custom", topicId?, title, characters, useTts }
 * Mọi lối vào nhận thêm `voice` (mã giọng, tuỳ chọn); không gửi → giọng gợi ý của bé là nhân vật chính, rồi giọng mặc định.
 * BE dựng khung trang + điểm dừng theo độ dài; truyện ở trạng thái draft.
 * Chi tiết truyện có thêm entry, scored, momentSummary, seedEvent, subSkills[{ id, nameVi, source, position }].
 */
export const createStory = async (payload) => (await call(api.post("/stories", payload))).data.story;

/** POST /stories/check-text { situation?, title? } — 422 khi có từ khoá Specialist chặn. Không gọi AI, không tính vi phạm. */
export const checkStoryText = (payload) => call(api.post("/stories/check-text", payload));

/**
 * POST /stories/analyze { situation (20–2000), characters: [{ characterId, isMain }], length, subSkillIds?: [1..2] }
 * → { momentSummary|null, seedEvent|null, subSkills: [{ id, code, nameVi, descriptionVi, skill: { id, caselCode, nameVi },
 *      source: "moment"|"need"|"parent", position }], analysisToken, expiresAt } — không trừ credit.
 * Lỗi: 422 lời kể có từ khoá chặn / tên lạ · 429 quá lượt trong ngày · 502 AI lỗi.
 */
export const analyzeStory = async (payload) => (await call(api.post("/stories/analyze", payload))).data;

export const deleteStory = (id) => call(api.delete(`/stories/${id}`));

// ---- Tủ sách của bé ----

/** GET /bookshelf/check/:storyId → { storyId, children: [{ childId, name, inBookshelf, addedAt }] } */
export const getShelfStatus = async (storyId) => (await call(api.get(`/bookshelf/check/${storyId}`))).data;

/** POST /bookshelf { childId, storyId }. 422 khi truyện chưa sẵn sàng (chưa hoàn tất / thiếu giọng đọc). */
export const addToShelf = (childId, storyId) => call(api.post("/bookshelf", { childId, storyId }));

export const removeFromShelf = (childId, storyId) => call(api.delete(`/bookshelf/${storyId}`, { params: { childId } }));

/** GET /stories/voices → [{ code, region, gender, label, isDefault, sampleUrl }] (6 giọng; sampleUrl null khi chưa sinh). */
export const getVoices = async () => (await call(api.get("/stories/voices"))).data.voices;

/**
 * PUT /stories/:id/voice { voice: code|null } → story. Truyện đã hoàn tất → đọc lại cả truyện (vài phút, không tốn credit);
 * 409 khi giọng đọc đang được tạo. Chỉ truyện riêng.
 */
export const setStoryVoice = async (id, voice) => (await call(api.put(`/stories/${id}/voice`, { voice }))).data.story;

/** POST /stories/:id/narration/retry → story. Chỉ đọc lại các đoạn lỗi / thiếu; 422 khi chưa hoàn tất. */
export const retryNarration = async (id) => (await call(api.post(`/stories/${id}/narration/retry`))).data.story;

/** POST /stories/:id/generate → { aiRequestId }. Giữ credit; 402 khi không đủ credit. */
export const generateStory = async (id) => (await call(api.post(`/stories/${id}/generate`))).data;

/** GET /stories/:id/generation → { status: queued|processing|succeeded|failed|blocked, errorCode, errorMessage } | null */
/**
 * GET /stories/ai-pricing → { lengths: [{ length, pages, checkpoints, credits }], images: { characterPortrait, scene, maxScenes } }
 * — giá AI viết theo độ dài và giá tranh AI.
 */
export const getAiPricing = async () => (await call(api.get("/stories/ai-pricing"))).data;

export const getGeneration = async (id) => (await call(api.get(`/stories/${id}/generation`))).data.generation;

// ---- Editor (mỗi lệnh trả lại toàn bộ truyện) ----

export const updatePage = async (storyId, pageId, contentText) =>
  (await call(api.put(`/stories/${storyId}/pages/${pageId}`, { contentText }))).data.story;

/**
 * Nhờ AI sửa một trang (chỉ truyện AI). Trả gợi ý, KHÔNG tự lưu:
 * { status: "ok", text, pageRewrite } | { status: "refused", reason, pageRewrite }.
 * currentText = chữ đang thấy trong ô (có thể chưa lưu).
 */
export const rewritePage = async (storyId, pageId, { instruction, currentText }) =>
  (await call(api.post(`/stories/${storyId}/pages/${pageId}/rewrite`, { instruction, currentText }))).data;

/** Lượt nhờ AI sửa trang hôm nay: { freePerDay, packSize, packCost, remaining }. */
export const getRewriteQuota = async () => (await call(api.get("/stories/page-rewrite/quota"))).data.pageRewrite;

/** Mua thêm một gói lượt (chỉ khi đã hết lượt) → { pageRewrite, creditBalance }. */
export const buyRewritePack = async () => (await call(api.post("/stories/page-rewrite/packs"))).data;

export const createPage = async (storyId) => (await call(api.post(`/stories/${storyId}/pages`, {}))).data.story;

export const deletePage = async (storyId, pageId) =>
  (await call(api.delete(`/stories/${storyId}/pages/${pageId}`))).data.story;

/** body: { question?, hint?, answerEmotion?, options?: [{ text, role?, isCorrect?, feedback? }] } */
export const updateCheckpoint = async (storyId, checkpointId, body) =>
  (await call(api.put(`/stories/${storyId}/checkpoints/${checkpointId}`, body))).data.story;

/** body: { type, afterPageId, targetToken? } — chỉ truyện tự viết */
export const createCheckpoint = async (storyId, body) =>
  (await call(api.post(`/stories/${storyId}/checkpoints`, body))).data.story;

export const deleteCheckpoint = async (storyId, checkpointId) =>
  (await call(api.delete(`/stories/${storyId}/checkpoints/${checkpointId}`))).data.story;

/** POST /stories/:id/review — hoàn tất; 422 kèm errors khi còn chỗ chưa viết xong */
export const reviewStory = async (id) => (await call(api.post(`/stories/${id}/review`))).data.story;

// ---- Nhân vật gia đình ----

/** GET /characters → [{ id, name, appearance, childId, child, portraitImageKey, … }] */
export const getCharacters = async () => (await call(api.get("/characters"))).data.characters;

/** POST /characters { name, appearance } */
export const createCharacter = async (payload) => (await call(api.post("/characters", payload))).data.character;

/** PUT /characters/:id { name?, appearance? } — nhân vật của bé không đổi tên ở đây (422) */
export const updateCharacter = async (id, payload) => (await call(api.put(`/characters/${id}`, payload))).data.character;

/** POST /characters/:id/portrait → 202 { character } — giữ credit, AI vẽ 1 chân dung (ảnh tham chiếu cho tranh). */
export const generatePortrait = async (id) => (await call(api.post(`/characters/${id}/portrait`))).data.character;

/** POST /stories/:id/images → bật tranh và vẽ mọi cảnh còn thiếu. */
export const drawStoryImages = async (id) => (await call(api.post(`/stories/${id}/images`))).data;

/** POST /stories/:id/scenes/:sceneId/image → vẽ lại một cảnh. */
export const redrawScene = async (id, sceneId) => (await call(api.post(`/stories/${id}/scenes/${sceneId}/image`))).data;

/**
 * PUT /stories/:id/cover { sceneId: uuid|null } → story. Bìa = tranh của cảnh đã chọn; null = mặc định (cảnh 1).
 * 422 khi cảnh chưa có tranh.
 */
export const setStoryCover = async (id, sceneId) => (await call(api.put(`/stories/${id}/cover`, { sceneId }))).data.story;

/** DELETE /characters/:id — xoá mềm; truyện cũ giữ nguyên nhân vật. Nhân vật của bé → 422 */
export const deleteCharacter = (id) => call(api.delete(`/characters/${id}`));
