import { Fragment, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, GitCompareArrows, Loader2, Lock } from "lucide-react";
import { DiffText } from "../../components/parent/selling/DiffPageRow";
import CaselTag from "../../components/parent/library/CaselTag";
import { DECISION_LABELS, DIFF_STATUS, LISTING_STATUS, REVIEW_TYPES } from "../../constants/moderation";
import { CHECKPOINT_TYPES, EMOTIONS } from "../../constants/story";
import { ROUTES } from "../../constants/routes";
import { useClaimReview, useDecideReview, useReview, useViewPage } from "../../hooks/useSpecialist";
import { toast } from "../../stores/toastStore";
import { formatListingPrice } from "../../utils/format";

const DECISIONS = {
  submission: [
    { value: "approved", label: "Duyệt & xuất bản", tone: "btn-primary" },
    { value: "changes_requested", label: "Yêu cầu sửa", tone: "btn-ghost" },
    { value: "rejected", label: "Từ chối", tone: "btn-ghost text-danger" },
  ],
  // Hậu kiểm truyện đã bán: giữ (truyện đang tạm gỡ thì bán lại) hoặc gỡ hẳn (BE tự cảnh cáo tác giả)
  followup: [
    { value: "approved", label: "Giữ truyện (bán tiếp)", tone: "btn-primary" },
    { value: "taken_down", label: "Gỡ hẳn & cảnh cáo tác giả", tone: "btn-ghost text-danger" },
  ],
};
const ROLE_LABELS = { constructive: "Xây dựng", avoidant: "Né tránh", impulsive: "Bốc đồng" };

// Nguồn gốc nội dung (origin): `ai` = AI viết, người bán chưa sửa chữ nào → Specialist soát kỹ hơn.
const ORIGIN_TAGS = {
  ai: { label: "AI viết, chưa chỉnh sửa", tone: "bg-amber-100 text-amber-900" },
  ai_edited: { label: "AI viết, đã chỉnh sửa", tone: "bg-secondary-tint text-secondary-dark" },
  human: { label: "Người viết", tone: "bg-surface text-navy/60" },
};

function OriginTag({ origin }) {
  const tag = ORIGIN_TAGS[origin];
  return tag ? <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${tag.tone}`}>{tag.label}</span> : null;
}

/** Chữ dạng token → tên chung người bán đặt (bản đăng bán không có tên thật). */
const withNames = (text, characters) =>
  (text ?? "").replace(/\{NV\d+\}/g, (t) => characters.find((c) => c.token === t)?.name ?? t);

function CheckpointBlock({ cp, characters }) {
  const n = (s) => withNames(s, characters);
  return (
    <div className="ml-4 space-y-2 rounded-card border-2 border-dashed border-outline bg-surface p-4 text-sm sm:ml-8">
      <p className="flex flex-wrap items-center gap-2 font-bold text-secondary-dark">
        Điểm dừng: {CHECKPOINT_TYPES[cp.type]?.label ?? cp.type} <OriginTag origin={cp.origin} />
      </p>
      <p>
        <b>Câu hỏi:</b> {n(cp.question)}
      </p>
      {cp.answerEmotion && (
        <p>
          <b>Đáp án:</b> {EMOTIONS[cp.answerEmotion] ?? cp.answerEmotion}
        </p>
      )}
      {cp.hint && (
        <p>
          <b>Gợi ý:</b> {n(cp.hint)}
        </p>
      )}
      {cp.options?.length > 0 && (
        <ul className="list-disc space-y-1 pl-5">
          {cp.options.map((o) => (
            <li key={o.id}>
              {n(o.text)}
              {o.isCorrect && <b className="text-secondary-dark"> ✓ đúng</b>}
              {o.role && <span className="text-navy/60"> ({ROLE_LABELS[o.role]})</span>}
              {o.feedback && <span className="text-navy/60"> → {n(o.feedback)}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Phiên bản cập nhật: tóm tắt khác biệt so với bản ngay trước + trang bị bỏ + hướng dẫn soát. */
function VersionCompare({ previous, listing, story }) {
  const [showDesc, setShowDesc] = useState(false);
  const { summary, pages } = previous.diff;
  const removed = pages.filter((p) => p.status === "removed");
  const prevNames = new Map(previous.characters.map((c) => [c.token, c.name]));
  const renamed = story.characters.filter((c) => prevNames.has(c.token) && prevNames.get(c.token) !== c.name);
  const priceChanged = previous.priceVnd !== listing.priceVnd;
  const descChanged = (previous.description ?? "") !== (listing.description ?? "");
  const tile = "rounded-2xl bg-surface px-4 py-3";
  const head = "text-xs font-extrabold uppercase tracking-wide text-navy/55";
  return (
    <section className="card space-y-3 border-2 border-primary/30 p-5" aria-label="So với phiên bản trước">
      <h2 className="flex items-center gap-2 text-lg">
        <GitCompareArrows size={20} className="text-primary-dark" /> So với Phiên bản {previous.versionNo}
        <span className="text-sm font-semibold text-navy/55">({previous.status === "published" ? "đang bán" : LISTING_STATUS[previous.status]?.label})</span>
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={tile}>
          <p className={head}>Trang</p>
          <p className="text-sm">
            <b className="text-primary-dark">{summary.edited} đã sửa</b> · <b className="text-secondary-dark">{summary.added} mới</b> · {summary.removed} bỏ · {summary.unchanged} giữ nguyên
          </p>
        </div>
        <div className={tile}>
          <p className={head}>Giá</p>
          <p className="text-sm">{priceChanged ? `${formatListingPrice(previous.priceVnd)} → ${formatListingPrice(listing.priceVnd)}` : `${formatListingPrice(listing.priceVnd)} (giữ nguyên)`}</p>
        </div>
        <div className={tile}>
          <p className={head}>Mô tả</p>
          <p className="text-sm">
            {descChanged ? (
              <button type="button" className="font-semibold text-primary-dark hover:underline" onClick={() => setShowDesc(!showDesc)}>
                Có thay đổi · {showDesc ? "ẩn" : "xem"}
              </button>
            ) : (
              "Giữ nguyên"
            )}
          </p>
        </div>
        <div className={tile}>
          <p className={head}>Tên nhân vật</p>
          <p className="text-sm">{renamed.length ? renamed.map((c) => `${prevNames.get(c.token)} → ${c.name}`).join(", ") : "Giữ nguyên"}</p>
        </div>
      </div>
      {showDesc && descChanged && (
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <div className="rounded-2xl border border-outline p-3"><p className={head}>Bản trước</p><DiffText before={previous.description ?? ""} after={listing.description ?? ""} side="before" /></div>
          <div className="rounded-2xl border-2 border-primary/30 p-3"><p className={head}>Bản đang duyệt</p><DiffText before={previous.description ?? ""} after={listing.description ?? ""} side="after" /></div>
        </div>
      )}
      {removed.length > 0 && (
        <div className="rounded-2xl bg-danger-tint/50 px-4 py-3 text-sm">
          <p className="font-bold text-danger">Trang bị bỏ so với bản trước</p>
          {removed.map((p) => (
            <p key={p.previousPageId} className="mt-1 text-navy/80">
              <b>Trang {p.previousPageOrder} (bản cũ):</b> {withNames(p.previousText, previous.characters)}
            </p>
          ))}
        </div>
      )}
      <p className="rounded-2xl bg-primary-tint px-4 py-2.5 text-sm text-primary-dark">
        Phiên bản {previous.versionNo} đã được duyệt. Tập trung soát kỹ trang <b>Đã sửa</b> và <b>Trang mới</b>; trang Giữ nguyên vẫn cần đánh dấu đã xem để đủ 100%.
        Duyệt xong, bản mới <b>bán song song</b> với bản cũ.
      </p>
    </section>
  );
}

// Không gian duyệt một truyện đăng bán: nhận bài → xem từng trang (đánh dấu đã xem, nhận xét) →
// quyết định. Nút Duyệt chỉ bật khi đã xem 100% trang; BE vẫn tự kiểm số trang đã xem.
function Workspace({ reviewId }) {
  const { data, isLoading, error } = useReview(reviewId);
  const claim = useClaimReview(reviewId);
  const view = useViewPage(reviewId);
  const decide = useDecideReview(reviewId);
  const [comment, setComment] = useState("");
  const [notes, setNotes] = useState({});
  const [strike, setStrike] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [compareOpen, setCompareOpen] = useState({});

  if (isLoading) return <Loader2 size={32} className="animate-spin text-primary" />;
  if (error) return <p className="card p-6 text-danger">{error.message}</p>;

  const { review, listing, seller, story, pageViews, previous } = data;
  const diffOf = new Map((previous?.diff.pages ?? []).filter((p) => p.pageId).map((p) => [p.pageId, p]));
  const viewed = new Map(pageViews.map((v) => [v.pageId, v]));
  const pagesTotal = story.pages.length;
  const pagesViewed = story.pages.filter((p) => viewed.has(p.id)).length;
  const canApprove = pagesViewed === pagesTotal;
  const cpAfter = new Map(story.checkpoints.map((c) => [c.afterPageId, c]));
  const aiUnedited = {
    pages: story.pages.filter((p) => p.origin === "ai").length,
    checkpoints: story.checkpoints.filter((c) => c.origin === "ai").length,
  };
  const decided = !!review.decidedAt;
  const canAct = review.claimedByMe && !decided;
  const isFollowup = review.reviewType !== "submission";
  const decisions = DECISIONS[isFollowup ? "followup" : "submission"];
  const type = REVIEW_TYPES[review.reviewType];
  const status = LISTING_STATUS[listing.status];

  const submit = (decision) =>
    decide.mutate(
      {
        decision,
        comment: comment.trim() || undefined,
        ...(decision === "rejected" && strike && { issueStrike: true }),
      },
      { onSuccess: () => toast.success("Đã lưu quyết định"), onError: (e) => toast.error(e.message) },
    );

  return (
    <div className="space-y-5">
      <Link to={ROUTES.SPECIALIST.DASHBOARD} className="inline-flex items-center gap-1 text-sm font-semibold text-navy/60 hover:text-primary">
        <ArrowLeft size={16} /> Hàng chờ
      </Link>

      <header className="card flex flex-wrap items-start justify-between gap-4 p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap gap-2">
            {type && <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${type.tone}`}>{type.label}</span>}
            {isFollowup && status && <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${status.tone}`}>{status.label}</span>}
            <CaselTag competency={story.topic?.competency} className="bg-secondary-tint" />
            <span className="tag-theme">{formatListingPrice(listing.priceVnd)}</span>
            {listing.hasAiContent && <span className="tag-eq">Có AI hỗ trợ</span>}
            {previous && (
              <span className="rounded-full bg-primary-tint px-2.5 py-0.5 text-xs font-bold text-primary-dark">
                Phiên bản {listing.versionNo} · cập nhật từ Phiên bản {previous.versionNo}
              </span>
            )}
          </div>
          <h1 className="text-2xl">{listing.title}</h1>
          <p className="text-sm text-navy/60">
            Người bán: <b>{seller}</b> • Bài học: {story.topic?.title ?? "không có"} • Nhân vật: {story.characters.map((c) => c.name).join(", ")}
          </p>
          {listing.description && <p className="text-sm text-navy/70">{listing.description}</p>}
        </div>
        {decided ? (
          <span className="rounded-full bg-secondary-tint px-3 py-1 text-sm font-bold text-secondary-dark">Đã quyết định: {DECISION_LABELS[review.decision] ?? review.decision}</span>
        ) : review.claimedByMe ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary-tint px-3 py-1 text-sm font-bold text-primary-dark">
            <Lock size={14} /> Bạn đang giữ bài đến {new Date(review.claimExpiresAt).toLocaleTimeString("vi-VN")}
          </span>
        ) : (
          <button type="button" onClick={() => claim.mutate(undefined, { onError: (e) => toast.error(e.message) })} disabled={claim.isPending} className="btn-primary">
            {claim.isPending && <Loader2 size={16} className="animate-spin" />} Nhận bài để duyệt
          </button>
        )}
      </header>

      {aiUnedited.pages + aiUnedited.checkpoints > 0 && (
        <p role="status" className="rounded-2xl border border-amber-300 bg-amber-100 px-4 py-3 text-sm text-amber-900">
          <b>Nội dung AI chưa chỉnh sửa:</b> {aiUnedited.pages}/{pagesTotal} trang, {aiUnedited.checkpoints}/{story.checkpoints.length} điểm dừng
          do AI viết và người bán chưa sửa chữ nào — hãy đọc kỹ hơn những phần này.
        </p>
      )}

      {previous && <VersionCompare previous={previous} listing={listing} story={story} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy/70" aria-live="polite">
          Đã xem {pagesViewed}/{pagesTotal} trang
        </p>
        {previous && (
          <label className="flex items-center gap-2 text-sm font-semibold text-navy/70">
            <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} className="h-4 w-4" />
            Chỉ hiện trang có thay đổi
          </label>
        )}
      </div>

      {story.pages.map((page) => {
        const seen = viewed.get(page.id);
        const cp = cpAfter.get(page.id);
        const d = diffOf.get(page.id);
        if (onlyChanged && d?.status === "unchanged") return null;
        const ds = d && DIFF_STATUS[d.status];
        const comparing = compareOpen[page.id];
        // Cung token -> dung ten moi cho ca hai ben: chi to phan noi dung khac (doi ten da bao o hop tom tat)
        const before = d ? withNames(d.previousText, story.characters) : "";
        const after = withNames(page.contentText, story.characters);
        return (
          <Fragment key={page.id}>
            <article className={`card space-y-3 p-5 ${seen ? "border-secondary/40" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex flex-wrap items-center gap-2 text-lg">
                  Trang {page.pageOrder} <OriginTag origin={page.origin} />
                  {ds && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${ds.tone}`}>{ds.label}</span>}
                  {d?.checkpointChanged && <span className="rounded-full bg-navy-tint px-2 py-0.5 text-xs font-bold text-navy">Đổi điểm dừng</span>}
                </h2>
                {seen ? (
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-secondary-dark">
                    <CheckCircle2 size={16} /> Đã xem
                  </span>
                ) : null}
              </div>
              {d?.status === "edited" && (
                <div role="group" aria-label="Cách xem" className="inline-flex rounded-full bg-navy-tint p-0.5 text-xs font-bold">
                  <button type="button" aria-pressed={!comparing} onClick={() => setCompareOpen((m) => ({ ...m, [page.id]: false }))} className={`rounded-full px-3 py-1 ${!comparing ? "bg-white shadow-low" : "text-navy/60"}`}>
                    Chỉ bản mới
                  </button>
                  <button type="button" aria-pressed={!!comparing} onClick={() => setCompareOpen((m) => ({ ...m, [page.id]: true }))} className={`rounded-full px-3 py-1 ${comparing ? "bg-white shadow-low" : "text-navy/60"}`}>
                    So với bản cũ
                  </button>
                </div>
              )}
              {comparing && d?.status === "edited" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-outline p-3">
                    <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-navy/55">Phiên bản {previous.versionNo}</p>
                    <DiffText before={before} after={after} side="before" />
                  </div>
                  <div className="rounded-2xl border-2 border-primary/30 p-3">
                    <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-primary-dark">Phiên bản {listing.versionNo} (đang duyệt)</p>
                    <DiffText before={before} after={after} side="after" />
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-line">{after}</p>
              )}
              {page.audioUrl && <audio controls preload="none" src={page.audioUrl} className="h-9 w-full max-w-md" aria-label={`Giọng đọc trang ${page.pageOrder}`} />}
              {canAct && (
                <div className="flex flex-wrap items-end gap-2">
                  <input
                    value={notes[page.id] ?? seen?.comment ?? ""}
                    onChange={(e) => setNotes((m) => ({ ...m, [page.id]: e.target.value }))}
                    placeholder="Nhận xét cho trang này (người bán sẽ thấy nếu chưa duyệt; không bắt buộc)"
                    aria-label={`Nhận xét trang ${page.pageOrder}`}
                    className="min-w-56 flex-1 rounded-card border-2 border-outline px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => view.mutate({ pageId: page.id, comment: notes[page.id] })}
                    disabled={view.isPending}
                    className="btn-ghost px-4 py-2 text-sm"
                  >
                    <Eye size={16} /> {seen ? "Lưu nhận xét" : "Đánh dấu đã xem"}
                  </button>
                </div>
              )}
              {!canAct && seen?.comment && <p className="text-sm text-navy/60">Nhận xét: {seen.comment}</p>}
            </article>
            {cp && <CheckpointBlock cp={cp} characters={story.characters} />}
          </Fragment>
        );
      })}

      <section className="card space-y-3 p-5">
        <h2 className="text-lg">Quyết định</h2>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={!canAct}
          rows={3}
          placeholder={isFollowup ? "Nhận xét chung (bắt buộc khi gỡ hẳn — người bán thấy đây là lý do cảnh cáo)" : "Nhận xét chung (bắt buộc khi yêu cầu sửa / từ chối)"}
          aria-label="Nhận xét chung"
          className="w-full rounded-card border-2 border-outline p-3 text-sm"
        />
        {!isFollowup && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" disabled={!canAct} checked={strike} onChange={(e) => setStrike(e.target.checked)} className="h-4 w-4" />
            Khi từ chối: cảnh cáo tác giả (vi phạm nghiêm trọng, cố ý)
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          {decisions.map((d) => (
            <button
              key={d.value}
              type="button"
              disabled={!canAct || decide.isPending || (d.value === "approved" && !canApprove)}
              title={d.value === "approved" && !canApprove ? "Cần xem hết các trang" : undefined}
              onClick={() => submit(d.value)}
              className={`${d.tone} disabled:opacity-50`}
            >
              {decide.isPending && decide.variables?.decision === d.value && <Loader2 size={16} className="animate-spin" />}
              {d.label}
            </button>
          ))}
        </div>
        {canAct && !canApprove && (
          <p className="text-xs text-navy/60">
            Xem hết {pagesTotal} trang (bấm “Đánh dấu đã xem”) để bật nút {decisions[0].label}.
          </p>
        )}
        {decided && review.comment && <p className="text-sm text-navy/60">Nhận xét đã gửi: {review.comment}</p>}
      </section>
    </div>
  );
}

function ReviewWorkspacePage() {
  const { storyId: reviewId } = useParams();
  return <Workspace key={reviewId} reviewId={reviewId} />;
}

/** /specialist/workspace → về hàng chờ để chọn bài. */
export function WorkspaceIndexRedirect() {
  return <Navigate to={ROUTES.SPECIALIST.DASHBOARD} replace />;
}

export default ReviewWorkspacePage;
