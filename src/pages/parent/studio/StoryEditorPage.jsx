import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Bot, CheckCircle2, Clock, Loader2, PenLine, Plus, RefreshCw, RotateCcw, Store, Trash2 } from "lucide-react";
import CaselTag from "../../../components/parent/library/CaselTag";
import CoverPicker from "../../../components/parent/studio/CoverPicker";
import StoryVoiceCard from "../../../components/parent/studio/StoryVoiceCard";
import CheckpointEditor from "../../../components/parent/studio/CheckpointEditor";
import GenerationPanel from "../../../components/parent/studio/GenerationPanel";
import NarrationPanel from "../../../components/parent/studio/NarrationPanel";
import { narrationState } from "../../../components/parent/studio/narrationState";
import ShelfPanel from "../../../components/parent/studio/ShelfPanel";
import ScenePicture from "../../../components/parent/studio/ScenePicture";
import PageEditor from "../../../components/parent/studio/PageEditor";
import { CHECKPOINT_TYPES, NEEDS_TARGET, STORY_STATUS_LABELS } from "../../../constants/story";
import { STORY_LENGTH_LABELS } from "../../../constants/casel";
import { ROUTES } from "../../../constants/routes";
import {
  isGenerating,
  useAiPricing,
  useDeleteStory,
  useGenerateStory,
  useGeneration,
  useStory,
  useStoryEditor,
  useStoryImages,
} from "../../../hooks/useStudio";
import useAuthStore from "../../../stores/authStore";
import { toast } from "../../../stores/toastStore";
import { Button, ConfirmDialog, Select } from "../../../components/ui";
import { getMyListings } from "../../../services/sellingService";
import { groupListingChains, versionLabel } from "../../../utils/listingVersions";

// Lỗi theo đường dẫn của BE: "pages.<id>" / "checkpoints.<id>" → câu báo, để tô đỏ đúng chỗ
const gapsByPath = (errors) => Object.fromEntries(errors.map((e) => [e.path, e.message]));
// "pages.<id>" → id phần tử "page-<id>" (PageEditor), "checkpoints.<id>" → "checkpoint-<id>"
// Từ `warn` (chuyên gia đặt) vẫn lưu được → nhắc phụ huynh cân nhắc; từ `block` BE trả 422 như một chỗ thiếu
const warningsByPath = (warnings = []) => {
  const byPath = {};
  for (const w of warnings) (byPath[w.path] ??= []).push(`“${w.keyword}”`);
  return Object.fromEntries(Object.entries(byPath).map(([path, kws]) => [path, `Có từ nên cân nhắc với bé: ${kws.join(", ")}. Ba mẹ xem diễn đạt nhẹ nhàng hơn nhé.`]));
};
const isKeywordBlock = (e) => e.message?.startsWith("Có từ không phù hợp");
const elementIdOf = (path = "") => path.replace(/^pages\./, "page-").replace(/^checkpoints\./, "checkpoint-");

/** Thêm điểm dừng sau một trang (chỉ truyện tự viết). BE kiểm luật: không sau trang 1, reflection chỉ ở cuối… */
function AddCheckpointForm({ page, characters, onAdd, adding, onCancel }) {
  const [type, setType] = useState("emotion_self");
  const others = characters.filter((c) => !c.isMain);
  const [target, setTarget] = useState(others[0]?.token ?? "");
  const needsTarget = NEEDS_TARGET.includes(type);

  return (
    <div className="ml-4 flex flex-wrap items-end gap-3 rounded-card border-2 border-dashed border-outline bg-surface p-4 sm:ml-10">
      <label className="min-w-56 flex-1">
        <span className="mb-1.5 block text-sm font-semibold">Kiểu điểm dừng sau trang {page.pageOrder}</span>
        <Select value={type} onChange={setType} options={Object.entries(CHECKPOINT_TYPES).map(([value, { label }]) => ({ value, label }))} />
      </label>
      {needsTarget && (
        <label className="min-w-44">
          <span className="mb-1.5 block text-sm font-semibold">Hỏi về</span>
          <Select value={target} onChange={setTarget} options={others.map((c) => ({ value: c.token, label: c.name ?? c.token }))} />
        </label>
      )}
      <div className="flex gap-2">
        <Button variant="ghost" size="lg" onClick={onCancel}>
          Hủy
        </Button>
        <Button
          size="lg"
          loading={adding}
          disabled={needsTarget && !target}
          onClick={() => onAdd({ type, afterPageId: page.id, ...(needsTarget && { targetToken: target }) })}
        >
          Thêm điểm dừng
        </Button>
      </div>
    </div>
  );
}

/** Xóa cả truyện: nút phụ rõ ràng, bấm thì hỏi lại bằng hộp xác nhận. */
function DeleteStoryButton({ onConfirm, deleting, disabled }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        variant="dangerGhost"
        size="sm"
        icon={Trash2}
        onClick={() => setConfirming(true)}
        disabled={disabled}
      >
        Xóa truyện
      </Button>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={onConfirm}
        loading={deleting}
        title="Xóa truyện này?"
        description="Truyện, các trang và điểm dừng sẽ bị xóa và không khôi phục được."
        cancelLabel="Giữ lại"
        confirmLabel="Xóa truyện"
      />
    </>
  );
}

/** Dòng trạng thái trên thanh Hoàn tất: chưa hoàn tất / đang tạo giọng đọc (x/y đoạn) / sẵn sàng / lỗi. */
function FinishBarStatus({ story, voice }) {
  if (!story.reviewedAt) return <p className="min-w-0 flex-1 text-sm text-navy/65">Xem lại hết các trang và điểm dừng rồi bấm hoàn tất.</p>;
  if (!voice) return <p className="min-w-0 flex-1 text-sm text-navy/65">Truyện đã hoàn tất. Sửa thêm thì bấm hoàn tất lại.</p>;
  const { phase, percent, n } = voice;
  if (phase === "working") {
    return (
      <div className="min-w-0 flex-1 space-y-1.5" aria-live="polite">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Loader2 size={16} className="shrink-0 animate-spin text-primary" />
          Đang tạo giọng đọc · {n.ready}/{n.total} đoạn
          <span className="hidden font-normal text-navy/55 sm:inline">— ba mẹ có thể rời trang</span>
        </p>
        <div className="h-1.5 overflow-hidden rounded-full bg-navy-tint" role="progressbar" aria-label="Tiến độ giọng đọc" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
        </div>
      </div>
    );
  }
  if (phase === "ready") {
    return (
      <p className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-secondary-dark" aria-live="polite">
        <CheckCircle2 size={16} className="shrink-0" /> Giọng đọc đã sẵn sàng — bé nghe được truyện này.
      </p>
    );
  }
  return (
    <p className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-danger" aria-live="polite">
      <AlertTriangle size={16} className="shrink-0" />
      {phase === "failed" ? `Còn ${n.failed + n.missing} đoạn giọng đọc chưa tạo được.` : `Có ${n.missing} đoạn đã sửa chữ — bấm hoàn tất lại để đọc lại.`}
    </p>
  );
}

/**
 * Truyện của nhà đang có trên Chợ (hoặc đang chờ duyệt lần đầu): băng báo + nút "Cập nhật phiên bản".
 * Sửa ở đây không đổi bản đang bán.
 */
function OnSaleBanner({ group }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-secondary-tint px-4 py-3 text-sm text-secondary-dark">
      <Store size={18} className="shrink-0" />
      <p className="min-w-0 flex-1">
        Truyện này đang bán với tên <b>“{group.title}”</b>
        {group.liveCount > 0 && ` (${group.liveCount} phiên bản)`}. Sửa ở đây chỉ đổi truyện của nhà — bản đang bán giữ nguyên.
      </p>
      {group.pending ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-bold text-navy/70">
          <Clock size={15} /> {versionLabel(group.pending.versionNo)} đang chờ duyệt
        </span>
      ) : (
        <Link to={ROUTES.PARENT.sellingUpdate(group.latestLive.id)} className="btn-primary px-4 py-2 text-sm">
          <RefreshCw size={15} /> Cập nhật phiên bản
        </Link>
      )}
    </div>
  );
}

function StoryEditorPage() {
  const { storyId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const removeStory = useDeleteStory();
  const { data: story, isLoading, error } = useStory(storyId);
  const { data: myListings } = useQuery({ queryKey: ["selling", "listings"], queryFn: getMyListings, staleTime: 30_000, enabled: story?.kind === "private" });
  const isCustom = story?.length === "custom";
  const generation = useGeneration(storyId, { enabled: !!story && !isCustom });
  const generate = useGenerateStory(storyId);
  const pricing = useAiPricing();
  const images = useStoryImages(storyId);
  const editor = useStoryEditor(storyId);
  const creditBalance = useAuthStore((s) => s.user?.wallet?.creditBalance);
  const [gaps, setGaps] = useState({});
  const [confirmDrift, setConfirmDrift] = useState(false);
  const [addingAfter, setAddingAfter] = useState(null);
  const voice = narrationState(story);

  // Giọng đọc chạy xong (đang tạo -> sẵn sàng / lỗi) trong lúc ba mẹ còn ở trang -> báo ngay.
  const prevPhase = useRef(voice?.phase);
  useEffect(() => {
    if (prevPhase.current === "working" && voice?.phase === "ready") toast.success("Giọng đọc đã sẵn sàng — bé nghe được truyện này rồi");
    if (prevPhase.current === "working" && voice?.phase === "failed") toast.error("Có đoạn giọng đọc bị lỗi — ba mẹ bấm “Thử lại” nhé");
    prevPhase.current = voice?.phase;
  }, [voice?.phase]);

  if (isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 size={32} className="animate-spin text-primary" />
      </div>
    );
  }
  if (error) return <p className="card p-6 text-danger">{error.message}</p>;

  const characters = story.characters;
  // Bản nháp phiên bản mới của truyện đang bán (kind published, chưa gắn listing): chỉ sửa chữ / điểm dừng.
  const isDraft = story.kind === "published";
  const versionOf = searchParams.get("versionOf");
  const backToUpdate = versionOf ? ROUTES.PARENT.sellingUpdate(versionOf) : ROUTES.PARENT.SELLING;
  const onSale = isDraft ? null : groupListingChains(myListings ?? []).find((g) => g.sourceStoryId === story.id && (g.latestLive || g.pending));
  const busy = story.status === "generating" || isGenerating(generation.data);
  const allEmpty = story.pages.every((p) => !p.contentText);
  const neverGenerated = !isCustom && !generation.data && allEmpty;
  const failedEmpty = ["failed", "blocked"].includes(generation.data?.status) && allEmpty;
  // Truyện AI chưa có chữ (chưa sinh / sinh lỗi) → chỉ hiện khung sinh truyện, chưa hiện editor
  const showEditor = !busy && !neverGenerated && !failedEmpty;
  const warnings = warningsByPath(story.keywordWarnings);
  const checkpointAfter = new Map(story.checkpoints.map((c) => [c.afterPageId, c]));
  const sceneById = new Map((story.scenes ?? []).map((sc) => [sc.id, sc]));
  // Truyện bật tranh mà còn cảnh chưa vẽ (không có cảnh nào đang vẽ): thường do hết credit giữa chừng
  const scenesDrawing = (story.scenes ?? []).some((s) => ["queued", "generating"].includes(s.imageStatus));
  const missingScenes =
    story.useAiImage && !scenesDrawing ? (story.scenes ?? []).filter((s) => s.description?.trim() && s.imageStatus === "none") : [];
  const sceneCost = pricing.data?.images?.scene;
  const lackCredit = sceneCost != null && creditBalance != null && creditBalance < sceneCost;
  const sceneFirstPage = new Map();
  const scenePages = new Map();
  for (const p of story.pages) {
    if (!sceneFirstPage.has(p.sceneId)) sceneFirstPage.set(p.sceneId, p.id);
    scenePages.set(p.sceneId, [...(scenePages.get(p.sceneId) ?? []), p.pageOrder]);
  }
  const scenePageRange = new Map(
    [...scenePages].map(([id, orders]) => [id, orders.length > 1 ? `trang ${orders[0]}–${orders[orders.length - 1]}` : `trang ${orders[0]}`]),
  );

  const run = (mutation, args, { success, after } = {}) =>
    mutation.mutate(args, {
      onSuccess: () => {
        if (success) toast.success(success);
        after?.();
      },
      onError: (err) => {
        if (err.errors?.length) setGaps((g) => ({ ...g, ...gapsByPath(err.errors) }));
        toast.error(err.errors?.[0]?.message || err.message);
      },
    });

  // Trang ngay truoc diem dung da khac nhieu so voi ban AI: chi nhac (hop xac nhan), khong chan.
  const driftPages = story.pages.filter((p) => p.drift);
  const requestFinish = () => (driftPages.length ? setConfirmDrift(true) : finish());
  const reviewDrift = () => {
    setConfirmDrift(false);
    document.getElementById(`page-${driftPages[0].id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const finish = () =>
    editor.review.mutate(undefined, {
      onSuccess: (updated) => {
        setGaps({});
        if (isDraft) {
          toast.success("Đã hoàn tất bản nháp — tiếp tục xem thay đổi");
          navigate(backToUpdate);
          return;
        }
        toast.success(
          updated?.narration?.pending > 0
            ? "Đã hoàn tất — đang tạo giọng đọc, xong là thêm vào tủ sách được"
            : "Đã hoàn tất truyện — bấm \"Thêm vào tủ sách\" để bé đọc",
        );
        navigate(ROUTES.PARENT.STUDIO);
      },
      onError: (err) => {
        const found = gapsByPath(err.errors ?? []);
        setGaps(found);
        const first = err.errors?.[0]?.path;
        if (first) document.getElementById(elementIdOf(first))?.scrollIntoView({ behavior: "smooth", block: "center" });
        const blocked = (err.errors ?? []).filter(isKeywordBlock).length;
        toast.error(
          blocked ? `Còn ${blocked} chỗ có từ không phù hợp cho bé, ba mẹ sửa giúp nhé` : err.errors?.length ? `Còn ${err.errors.length} chỗ chưa viết xong` : err.message,
        );
      },
    });

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-4">
      {isDraft ? (
        <div className="sticky top-2 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-[#f3d27a] bg-[#ffe9b8] px-4 py-3 text-sm text-[#4a3300] shadow-low">
          <PenLine size={18} className="shrink-0" />
          <p className="min-w-0 flex-1">
            <b>Bạn đang sửa bản nháp phiên bản mới</b> của “{story.title}” (đang bán). Truyện của nhà và bản đang bán không đổi. Sửa xong bấm Hoàn tất.
          </p>
          <Link to={backToUpdate} className="inline-flex items-center gap-1.5 rounded-full bg-[#4a3300] px-4 py-2 font-bold text-white hover:bg-[#3a2800]">
            <ArrowLeft size={15} /> Quay lại cập nhật phiên bản
          </Link>
        </div>
      ) : (
        <Link to={ROUTES.PARENT.STUDIO} className="group inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-sm font-semibold text-navy/60 transition hover:text-primary-dark">
          <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" /> Truyện của ba mẹ
        </Link>
      )}

      <header className="card space-y-3 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <CaselTag competency={story.topic?.competency} className="bg-secondary-tint" />
          <span className="tag-theme">
            {isCustom ? <PenLine size={12} /> : <Bot size={12} />}
            {isCustom ? "Tự viết" : `${story.entry === "family" ? "Kể chuyện nhà mình" : "AI viết giúp"} · ${STORY_LENGTH_LABELS[story.length]}`}
          </span>
          {story.entry === "family" && story.scored === false && <span className="tag-eq">Không chấm điểm</span>}
          <span className="tag-eq">{story.reviewedAt ? "Đã hoàn tất" : STORY_STATUS_LABELS[story.status]}</span>
        </div>
        <h1 className="text-2xl">{story.title}</h1>
        <p className="text-sm text-navy/65">
          {story.topic ? (
            <>
              Chuyện mẫu: <span className="font-semibold text-navy">{story.topic.title}</span> ·{" "}
            </>
          ) : null}
          Nhân vật:{" "}
          {characters.map((c) => c.name).filter(Boolean).join(", ")}
        </p>
        {story.entry === "family" && (story.momentSummary || story.seedEvent || story.subSkills?.length > 0) && (
          <div className="space-y-1 rounded-2xl bg-surface px-4 py-3 text-sm text-navy/70">
            {story.momentSummary && <p>Khoảnh khắc: <span className="font-semibold text-navy">{story.momentSummary}</span></p>}
            {story.seedEvent && <p>Truyện thêm: <span className="font-semibold text-navy">{story.seedEvent}</span></p>}
            {story.subSkills?.length > 0 && (
              <p>
                Bé tập:{" "}
                <span className="font-semibold text-navy">
                  {[...story.subSkills].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((s) => s.nameVi).join(" · ")}
                </span>
              </p>
            )}
            <p className="text-xs text-navy/50">Muốn đổi lời kể hay nhân vật, ba mẹ hãy tạo truyện mới.</p>
          </div>
        )}
        {onSale && <OnSaleBanner group={onSale} />}
        {!isDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy/[0.06] pt-4">
          {story.reviewedAt && !onSale ? (
            <Button variant="secondary" size="md" icon={Store} to={ROUTES.PARENT.sellingNew(story.id)}>
              Đăng bán truyện này
            </Button>
          ) : (
            <span />
          )}
          <DeleteStoryButton
          disabled={busy}
          deleting={removeStory.isPending}
          onConfirm={() =>
            removeStory.mutate(storyId, {
              onSuccess: () => {
                toast.success("Đã xóa truyện");
                navigate(ROUTES.PARENT.STUDIO, { replace: true });
              },
              onError: (err) => toast.error(err.message),
            })
          }
          />
        </div>
        )}
      </header>

      {!isCustom && (
        <GenerationPanel
          cost={pricing.data?.lengths?.find((p) => p.length === story.length)?.credits}
          generation={generation.data}
          busy={busy}
          neverGenerated={neverGenerated}
          onStart={() => run(generate)}
          starting={generate.isPending}
          startError={generate.error?.status === 402 ? "Ba mẹ không đủ credit để AI viết truyện." : generate.error?.message}
        />
      )}

      {showEditor && !isDraft && (
        <NarrationPanel
          story={story}
          retrying={editor.retryNarration.isPending}
          onRetry={() => run(editor.retryNarration, undefined, { success: "Đang tạo lại giọng đọc" })}
        />
      )}
      {showEditor && !isDraft && <ShelfPanel story={story} />}
      {showEditor && story.kind !== "published" && <CoverPicker story={story} disabled={busy} />}
      {showEditor && story.kind !== "published" && story.useTts && <StoryVoiceCard story={story} disabled={busy} />}

      {showEditor && (
        <>
          {!isDraft && !isCustom && !story.useAiImage && story.scenes?.some((s) => s.description?.trim()) && (
            <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
              <div className="min-w-0">
                <p className="font-semibold">Thêm tranh minh hoạ AI</p>
                <p className="text-sm text-navy/60">
                  AI vẽ {story.scenes.length} cảnh theo chân dung nhân vật
                  {pricing.data?.images ? ` · ${pricing.data.images.scene} credit/cảnh, chân dung còn thiếu ${pricing.data.images.characterPortrait} credit` : ""}.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  images.drawAll.mutate(undefined, {
                    onSuccess: () => toast.success("Đang vẽ tranh cho truyện"),
                    onError: (e) => toast.error(e.message),
                  })
                }
                disabled={busy || images.drawAll.isPending}
                className="btn-primary px-6 py-2.5 whitespace-nowrap"
              >
                {images.drawAll.isPending && <Loader2 size={18} className="animate-spin" />} Vẽ tranh cho truyện
              </button>
            </div>
          )}
          {!isDraft && missingScenes.length > 0 && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-amber-300 bg-amber-100 p-5 text-amber-900">
              <div className="flex min-w-0 gap-3">
                <AlertTriangle size={20} className="mt-0.5 shrink-0" />
                <div className="text-sm">
                  <p className="font-bold">
                    {missingScenes.length}/{story.scenes.length} cảnh chưa có tranh
                  </p>
                  <p>
                    {sceneCost != null && `Vẽ tiếp cần ${missingScenes.length * sceneCost} credit, ba mẹ đang có ${creditBalance ?? "…"} credit. `}
                    {lackCredit ? (
                      <>
                        Thường là do hết credit lúc vẽ.{" "}
                        <Link to={ROUTES.PARENT.BILLING} className="font-bold underline">
                          Nâng gói
                        </Link>{" "}
                        rồi quay lại vẽ tiếp.
                      </>
                    ) : (
                      "Bé vẫn đọc được truyện, cảnh chưa có tranh sẽ hiện nền màu."
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  images.drawAll.mutate(undefined, {
                    onSuccess: () => toast.success("Đang vẽ tiếp tranh cho truyện"),
                    onError: (e) => toast.error(e.message),
                  })
                }
                disabled={busy || images.drawAll.isPending || lackCredit}
                className="btn-primary px-6 py-2.5 whitespace-nowrap disabled:opacity-60"
              >
                {images.drawAll.isPending && <Loader2 size={18} className="animate-spin" />} Vẽ tiếp {missingScenes.length} cảnh
              </button>
            </div>
          )}
          {story.pages.map((page) => {
            const cp = checkpointAfter.get(page.id);
            // Tranh của cảnh đặt trên trang đầu tiên của cảnh đó
            const scene = story.useAiImage ? sceneById.get(page.sceneId) : null;
            const firstOfScene = scene && sceneFirstPage.get(scene.id) === page.id;
            return (
              <Fragment key={page.id}>
                {firstOfScene && (
                  <ScenePicture
                    scene={scene}
                    pageRange={scenePageRange.get(scene.id)}
                    cost={pricing.data?.images?.scene}
                    disabled={busy}
                    redrawing={images.redraw.isPending && images.redraw.variables === scene.id}
                    onRedraw={
                      isDraft
                        ? undefined // bản nháp dùng lại tranh của bản đang bán
                        : () =>
                            images.redraw.mutate(scene.id, {
                              onSuccess: () => toast.success("Đang vẽ lại cảnh"),
                              onError: (e) => toast.error(e.message),
                            })
                    }
                  />
                )}
                <PageEditor
                  key={`${page.id}:${page.contentText}`}
                  page={page}
                  storyId={isCustom ? undefined : story.id}
                  characters={characters}
                  disabled={busy}
                  gap={gaps[`pages.${page.id}`]}
                  warning={warnings[`pages.${page.id}`]}
                  saving={editor.updatePage.isPending && editor.updatePage.variables?.pageId === page.id}
                  onSave={(contentText) =>
                    run(editor.updatePage, { pageId: page.id, contentText }, {
                      success: `Đã lưu trang ${page.pageOrder}`,
                      after: () => setGaps((g) => ({ ...g, [`pages.${page.id}`]: undefined })),
                    })
                  }
                  onDelete={isCustom ? () => run(editor.deletePage, page.id, { success: "Đã xóa trang" }) : undefined}
                  deleting={editor.deletePage.isPending && editor.deletePage.variables === page.id}
                />
                {cp && (
                  <CheckpointEditor
                    key={`${cp.id}:${JSON.stringify([cp.question, cp.hint, cp.answerEmotion, cp.options])}`}
                    checkpoint={cp}
                    storyEntry={story.entry}
                    characters={characters}
                    disabled={busy}
                    gap={gaps[`checkpoints.${cp.id}`]}
                    warning={warnings[`checkpoints.${cp.id}`]}
                    saving={editor.updateCheckpoint.isPending && editor.updateCheckpoint.variables?.checkpointId === cp.id}
                    onSave={(body, done) =>
                      run(editor.updateCheckpoint, { checkpointId: cp.id, body }, {
                        success: "Đã lưu điểm dừng",
                        after: () => {
                          done();
                          setGaps((g) => ({ ...g, [`checkpoints.${cp.id}`]: undefined }));
                        },
                      })
                    }
                    onDelete={isCustom ? () => run(editor.deleteCheckpoint, cp.id, { success: "Đã xóa điểm dừng" }) : undefined}
                    deleting={editor.deleteCheckpoint.isPending && editor.deleteCheckpoint.variables === cp.id}
                  />
                )}
                {isCustom && !cp && page.pageOrder > 1 &&
                  (addingAfter === page.id ? (
                    <AddCheckpointForm
                      page={page}
                      characters={characters}
                      adding={editor.createCheckpoint.isPending}
                      onCancel={() => setAddingAfter(null)}
                      onAdd={(body) =>
                        run(editor.createCheckpoint, body, { success: "Đã thêm điểm dừng", after: () => setAddingAfter(null) })
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingAfter(page.id)}
                      className="group ml-4 flex w-[calc(100%-1rem)] cursor-pointer items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-secondary/40 bg-white/60 px-4 py-3 text-sm font-bold text-secondary-dark transition duration-200 hover:border-secondary hover:bg-secondary-tint/60 active:scale-[0.99] sm:ml-10 sm:w-[calc(100%-2.5rem)]"
                    >
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-secondary-tint transition group-hover:bg-secondary group-hover:text-white">
                        <Plus size={14} />
                      </span>
                      Thêm điểm dừng sau trang {page.pageOrder}
                    </button>
                  ))}
              </Fragment>
            );
          })}

          {isCustom && (
            <button
              type="button"
              onClick={() => run(editor.createPage, undefined, { success: "Đã thêm trang" })}
              disabled={editor.createPage.isPending}
              className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-card border-[1.5px] border-dashed border-navy/20 bg-white/60 px-4 py-4 font-bold text-navy/65 transition duration-200 hover:border-primary hover:bg-primary-tint/40 hover:text-primary-dark active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-navy/[0.06] transition group-hover:bg-primary group-hover:text-white">
                {editor.createPage.isPending ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              </span>
              Thêm trang
            </button>
          )}
        </>
      )}

      {showEditor && (
        // Dinh day man hinh nhung nam TRONG cot noi dung: luon thang hang voi cac trang du sidebar thu gon hay mo rong.
        <div className="sticky z-20 rounded-2xl border border-outline bg-white/95 px-4 py-3 shadow-mid backdrop-blur" style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FinishBarStatus story={story} voice={voice} />
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {voice?.phase === "failed" && (
                <button
                  type="button"
                  onClick={() => run(editor.retryNarration, undefined, { success: "Đang tạo lại giọng đọc" })}
                  disabled={editor.retryNarration.isPending}
                  className="btn-ghost py-2.5 whitespace-nowrap disabled:opacity-60"
                >
                  {editor.retryNarration.isPending ? <Loader2 size={18} className="animate-spin" /> : <RotateCcw size={18} />} Thử lại
                </button>
              )}
              <button type="button" onClick={requestFinish} disabled={editor.review.isPending || busy} className="btn-primary whitespace-nowrap disabled:opacity-60">
                {editor.review.isPending ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
                Hoàn tất
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirmDrift}
        onClose={reviewDrift}
        onConfirm={() => {
          setConfirmDrift(false);
          finish();
        }}
        tone="warning"
        title="Vẫn hoàn tất truyện?"
        description={`Còn ${driftPages.length} trang đứng ngay trước câu hỏi đã khác nhiều so với bản AI viết, câu hỏi có thể không còn khớp với truyện. Ba mẹ có thể nhờ AI sửa trang đó cho khớp.`}
        confirmLabel="Vẫn hoàn tất"
        cancelLabel="Xem lại"
      />
    </div>
  );
}

export default StoryEditorPage;
