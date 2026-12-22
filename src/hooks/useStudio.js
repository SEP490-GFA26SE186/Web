import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  analyzeStory,
  checkStoryText,
  createCharacter,
  createCheckpoint,
  createPage,
  createStory,
  deleteCheckpoint,
  deletePage,
  deleteStory,
  generateStory,
  getCharacters,
  generatePortrait,
  drawStoryImages,
  redrawScene,
  getAiPricing,
  getGeneration,
  getStories,
  getStory,
  retryNarration,
  reviewStory,
  setStoryCover,
  setStoryVoice,
  getVoices,
  addToShelf,
  getShelfStatus,
  removeFromShelf,
  updateCheckpoint,
  updatePage,
  rewritePage,
  getRewriteQuota,
  buyRewritePack,
} from "../services/storyService";
import { getMe } from "../services/authService";
import useAuthStore from "../stores/authStore";
import { parentKeys } from "./useParent";

export const studioKeys = {
  all: ["studio"],
  list: (params) => ["studio", "list", params],
  story: (id) => ["studio", "story", id],
  generation: (id) => ["studio", "generation", id],
  characters: ["studio", "characters"],
  rewriteQuota: ["studio", "rewrite-quota"],
};

const ACTIVE = new Set(["queued", "processing"]);

/**
 * Credit trên topbar đọc từ user trong authStore (đồng bộ từ GET /auth/me) → sau mỗi thao tác giữ / hoàn credit
 * gọi lại /auth/me và ghi thẳng vào store, không chờ query ["auth","me"] tự tải lại.
 */
export const refreshCredit = async (queryClient) => {
  try {
    const me = await getMe();
    useAuthStore.getState().setUser(me);
    queryClient.setQueryData(["auth", "me", me.id], me);
  } catch {
    // Lỗi mạng thì giữ số cũ; lần tải /auth/me sau sẽ đúng lại
  }
};
export const isGenerating = (generation) => !!generation && ACTIVE.has(generation.status);

/**
 * Chân dung / tranh cảnh vẽ chạy nền: vẽ lỗi thì worker HOÀN credit sau vài giây. Trang đang hỏi lại tiến độ thấy số
 * mục đang vẽ giảm (xong hoặc lỗi) → tải lại credit trên topbar, không phải refresh trình duyệt.
 */
export const refreshCreditWhenDrawn = (queryClient, drawingBefore, drawingAfter) => {
  if (drawingAfter < drawingBefore) refreshCredit(queryClient);
};

/** Giá AI viết truyện theo độ dài (Admin chỉnh ở Cấu hình AI) — dùng để báo trước cho ba mẹ. */
export const useAiPricing = () =>
  useQuery({ queryKey: ["stories", "ai-pricing"], queryFn: getAiPricing, staleTime: 5 * 60_000 });

/** 6 giọng đọc + đoạn nghe thử (link có chữ ký, sống ~1 giờ → làm mới sau 30 phút). */
export const useVoices = () => useQuery({ queryKey: ["stories", "voices"], queryFn: getVoices, staleTime: 30 * 60_000 });

/** Đổi giọng đọc của truyện: truyện đã hoàn tất sẽ đọc lại → truyện tạm chưa sẵn sàng trong tủ sách của bé. */
export const useSetStoryVoice = (storyId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (voice) => setStoryVoice(storyId, voice),
    onSuccess: (story) => {
      queryClient.setQueryData(studioKeys.story(storyId), story);
      queryClient.invalidateQueries({ queryKey: ["studio", "list"] });
      queryClient.invalidateQueries({ queryKey: ["children"] });
      queryClient.invalidateQueries({ queryKey: ["kid", "shelf"] });
    },
  });
};

/** Giữ danh sách cũ khi đổi bộ lọc (không nhấp nháy). */
export const KEEP_PREVIOUS = { placeholderData: keepPreviousData };

export const useStories = (params, options) => useQuery({ queryKey: studioKeys.list(params), queryFn: () => getStories(params), ...options });

const DRAWING = new Set(["queued", "generating"]);
/** Còn tranh cảnh đang chờ / đang vẽ. */
export const isDrawingScenes = (story) => !!story?.scenes?.some((s) => DRAWING.has(s.imageStatus));

/** Đang tạo giọng đọc hoặc đang vẽ tranh thì tải lại mỗi 5 s để cập nhật tiến độ. */
const countDrawingScenes = (story) => story?.scenes?.filter((s) => DRAWING.has(s.imageStatus)).length ?? 0;

export const useStory = (id) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: studioKeys.story(id),
    queryFn: async () => {
      const before = countDrawingScenes(queryClient.getQueryData(studioKeys.story(id)));
      const story = await getStory(id);
      refreshCreditWhenDrawn(queryClient, before, countDrawingScenes(story));
      return story;
    },
    enabled: !!id,
    refetchInterval: (query) => (query.state.data?.narration?.pending > 0 || isDrawingScenes(query.state.data) ? 5000 : false),
  });
};

/** Vẽ tranh cả truyện / vẽ lại một cảnh: tải lại truyện + credit (đã giữ). */
export const useStoryImages = (id) => {
  const queryClient = useQueryClient();
  const done = () => {
    queryClient.invalidateQueries({ queryKey: studioKeys.story(id) });
    queryClient.invalidateQueries({ queryKey: studioKeys.characters });
    refreshCredit(queryClient);
  };
  return {
    drawAll: useMutation({ mutationFn: () => drawStoryImages(id), onSuccess: done }),
    redraw: useMutation({ mutationFn: (sceneId) => redrawScene(id, sceneId), onSuccess: done }),
  };
};

/** Tiến độ AI viết: hỏi lại mỗi 3 s khi job đang chạy; xong thì tải lại truyện và số credit. */
export const useGeneration = (id, { enabled = true } = {}) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: studioKeys.generation(id),
    queryFn: async () => {
      const generation = await getGeneration(id);
      if (generation && !ACTIVE.has(generation.status)) {
        queryClient.invalidateQueries({ queryKey: studioKeys.story(id) });
        refreshCredit(queryClient); // credit hoàn lại khi lỗi
      }
      return generation;
    },
    enabled: !!id && enabled,
    refetchInterval: (query) => (isGenerating(query.state.data) ? 3000 : false),
  });
};

/** Có chân dung đang chờ / đang vẽ thì tải lại mỗi 4 s. */
const countDrawingPortraits = (characters) => (Array.isArray(characters) ? characters : []).filter((c) => DRAWING.has(c.portraitStatus)).length;

export const useCharacters = () => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: studioKeys.characters,
    queryFn: async () => {
      const before = countDrawingPortraits(queryClient.getQueryData(studioKeys.characters));
      const characters = await getCharacters();
      refreshCreditWhenDrawn(queryClient, before, countDrawingPortraits(characters));
      return characters;
    },
    refetchInterval: (query) => (query.state.data?.some((c) => DRAWING.has(c.portraitStatus)) ? 4000 : false),
  });
};

/** Tạo / vẽ lại chân dung AI của nhân vật (giữ credit). */
export const useGeneratePortrait = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: generatePortrait,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studioKeys.characters });
      queryClient.invalidateQueries({ queryKey: ["children"] }); // childKeys.all — thẻ nhân vật ở trang Bé nhà mình
      refreshCredit(queryClient);
    },
  });
};

export const useCreateCharacter = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createCharacter,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studioKeys.characters });
      queryClient.invalidateQueries({ queryKey: parentKeys.subscription }); // usage.charactersCount
    },
  });
};

/** Kiểm từ khoá chặn trong lời kể / tên truyện trước khi sang bước sau. */
export const useCheckStoryText = () => useMutation({ mutationFn: checkStoryText });

/** Phân tích lời kể "Kể chuyện nhà mình" (10–30 giây, không trừ credit). */
export const useAnalyzeStory = () => useMutation({ mutationFn: analyzeStory });

export const useCreateStory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createStory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: studioKeys.all }),
  });
};

export const useGenerateStory = (id) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => generateStory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: studioKeys.generation(id) });
      queryClient.invalidateQueries({ queryKey: studioKeys.story(id) });
      refreshCredit(queryClient); // credit bị giữ
    },
  });
};

export const useShelfStatus = (storyId, { enabled = true } = {}) =>
  useQuery({ queryKey: ["studio", "shelf", storyId], queryFn: () => getShelfStatus(storyId), enabled: !!storyId && enabled });

/** Thêm / bỏ truyện trong tủ sách của một bé. */
export const useToggleShelf = (storyId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ childId, add }) => (add ? addToShelf(childId, storyId) : removeFromShelf(childId, storyId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["studio", "shelf", storyId] });
      queryClient.invalidateQueries({ queryKey: ["children"] });
    },
  });
};

export const useDeleteStory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteStory,
    onSuccess: () => {
      // Chỉ làm mới danh sách: đụng vào cache của truyện vừa xóa sẽ làm trang editor còn mở gọi lại → 404.
      // Cache đó không còn ai dùng sau khi rời trang nên React Query tự dọn.
      queryClient.invalidateQueries({ queryKey: ["studio", "list"] });
      queryClient.invalidateQueries({ queryKey: parentKeys.drafts });
    },
  });
};

/** Mọi lệnh editor trả lại toàn bộ truyện → ghi thẳng vào cache, không cần tải lại. */
const useEditorMutation = (storyId, mutationFn) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (story) => {
      queryClient.setQueryData(studioKeys.story(storyId), story);
      queryClient.invalidateQueries({ queryKey: ["studio", "list"] });
      queryClient.invalidateQueries({ queryKey: parentKeys.drafts });
    },
  });
};

/** Đổi ảnh bìa (sceneId = null → mặc định cảnh 1): bìa hiện ở studio, tủ sách của bé, chợ truyện → làm mới hết. */
export const useSetStoryCover = (storyId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sceneId) => setStoryCover(storyId, sceneId),
    onSuccess: (story) => {
      queryClient.setQueryData(studioKeys.story(storyId), story);
      queryClient.invalidateQueries({ queryKey: ["studio", "list"] });
      queryClient.invalidateQueries({ queryKey: parentKeys.drafts });
      queryClient.invalidateQueries({ queryKey: ["children"] }); // tủ sách / đang đọc dở của từng bé
      queryClient.invalidateQueries({ queryKey: ["kid", "shelf"] });
      queryClient.invalidateQueries({ queryKey: ["marketplace"] });
      queryClient.invalidateQueries({ queryKey: ["selling"] });
    },
  });
};

export const useStoryEditor = (storyId) => ({
  updatePage: useEditorMutation(storyId, ({ pageId, contentText }) => updatePage(storyId, pageId, contentText)),
  createPage: useEditorMutation(storyId, () => createPage(storyId)),
  deletePage: useEditorMutation(storyId, (pageId) => deletePage(storyId, pageId)),
  updateCheckpoint: useEditorMutation(storyId, ({ checkpointId, body }) => updateCheckpoint(storyId, checkpointId, body)),
  createCheckpoint: useEditorMutation(storyId, (body) => createCheckpoint(storyId, body)),
  deleteCheckpoint: useEditorMutation(storyId, (checkpointId) => deleteCheckpoint(storyId, checkpointId)),
  review: useEditorMutation(storyId, () => reviewStory(storyId)),
  retryNarration: useEditorMutation(storyId, () => retryNarration(storyId)),
});

// ---- Nhờ AI sửa trang ----

/** Lượt nhờ AI sửa trang còn lại hôm nay (chỉ tải khi truyện do AI viết). */
export const useRewriteQuota = (enabled = true) =>
  useQuery({ queryKey: studioKeys.rewriteQuota, queryFn: getRewriteQuota, enabled, staleTime: 30_000 });

/** Gợi ý của AI cho một trang; cập nhật số lượt ngay từ phản hồi. Lỗi 429 → tải lại số lượt. */
export const useRewritePage = (storyId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ pageId, instruction, currentText }) => rewritePage(storyId, pageId, { instruction, currentText }),
    onSuccess: (data) => queryClient.setQueryData(studioKeys.rewriteQuota, data.pageRewrite),
    onError: (err) => {
      if (err.status === 429) queryClient.invalidateQueries({ queryKey: studioKeys.rewriteQuota });
    },
  });
};

/** Mua gói lượt bằng credit → cập nhật số lượt và số credit trên topbar. */
export const useBuyRewritePack = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: buyRewritePack,
    onSuccess: (data) => {
      queryClient.setQueryData(studioKeys.rewriteQuota, data.pageRewrite);
      refreshCredit(queryClient);
    },
  });
};
