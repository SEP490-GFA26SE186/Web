import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, BookPlus, Bot, CalendarDays, ChevronRight, Clock, EyeOff, Globe, Loader2, Lock, PenLine, Plus, RefreshCw } from "lucide-react";
import CaselTag from "../../../components/parent/library/CaselTag";
import { coverOf } from "../../../components/parent/library/storyMeta";
import StoryCover from "../../../components/parent/StoryCover";
import ShelfDialog from "../../../components/parent/studio/ShelfDialog";
import { Button, SegmentedControl } from "../../../components/ui";
import { STORY_STATUS_LABELS } from "../../../constants/story";
import { STORY_LENGTH_LABELS } from "../../../constants/casel";
import { ROUTES } from "../../../constants/routes";
import { KEEP_PREVIOUS, useStories } from "../../../hooks/useStudio";
import { getMyListings } from "../../../services/sellingService";
import { groupListingChains, versionLabel } from "../../../utils/listingVersions";

const statusOf = (story) => {
  if (story.status === "generating") return { label: STORY_STATUS_LABELS.generating, tone: "bg-primary-tint text-primary-dark" };
  if (story.reviewedAt) return { label: "Đã hoàn tất", tone: "bg-secondary-tint text-secondary-dark" };
  if (story.status === "ready") return { label: "Chờ ba mẹ xem lại", tone: "bg-primary-tint text-primary-dark" };
  return { label: STORY_STATUS_LABELS.draft, tone: "bg-navy-tint text-navy" };
};

// Trạng thái trên Chợ truyện (story.publication.state từ GET /stories)
const PUBLICATION = {
  public: { label: "Công khai", hint: "Đang bán trên Chợ truyện", icon: Globe, tone: "bg-secondary-tint text-secondary-dark" },
  pending: { label: "Chờ duyệt đăng bán", hint: "Chuyên gia đang xem trước khi lên Chợ truyện", icon: Clock, tone: "bg-primary-tint text-primary-dark" },
  suspended: { label: "Tạm gỡ khỏi Chợ", hint: "Đang được kiểm duyệt lại", icon: EyeOff, tone: "bg-danger/10 text-danger" },
  private: { label: "Riêng tư", hint: "Chỉ gia đình mình đọc", icon: Lock, tone: "bg-navy-tint text-navy" },
};

const formatDay = (iso) => new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Ngày hiện trên thẻ: đã lên Chợ → ngày xuất bản; chưa → ngày hoàn tất, hoặc ngày tạo nếu còn nháp. */
const dateOf = (story) => {
  const pub = story.publication;
  if (pub?.publishedAt && (pub.state === "public" || pub.state === "suspended")) return { label: "Xuất bản", iso: pub.publishedAt };
  if (story.reviewedAt) return { label: "Hoàn tất", iso: story.reviewedAt };
  return { label: "Tạo", iso: story.createdAt };
};

const FILTERS = [
  { value: "all", label: "Tất cả" },
  { value: "private", label: "Riêng tư" },
  { value: "public", label: "Công khai" },
  { value: "pending", label: "Chờ duyệt" },
  { value: "suspended", label: "Tạm gỡ" },
];

const EMPTY_FILTER = {
  private: "Chưa có truyện riêng tư nào.",
  public: "Chưa có truyện nào đang bán trên Chợ truyện.",
  pending: "Không có truyện nào đang chờ duyệt đăng bán.",
  suspended: "Không có truyện nào bị tạm gỡ.",
};

// Danh sách truyện riêng ba mẹ đã tạo (GET /stories), lọc theo trạng thái trên Chợ truyện
function StudioPage() {
  const [filter, setFilter] = useState("all");
  const { data, isLoading, isPlaceholderData, error } = useStories({ limit: 50, ...(filter !== "all" && { publication: filter }) }, KEEP_PREVIOUS);
  const stories = data?.data ?? [];
  // Truyện của nhà đang có trên Chợ → tên đang bán + lối vào "Cập nhật phiên bản"
  const { data: myListings } = useQuery({ queryKey: ["selling", "listings"], queryFn: getMyListings, staleTime: 30_000 });
  const saleOf = new Map(groupListingChains(myListings ?? []).filter((g) => g.sourceStoryId && (g.latestLive || g.pending)).map((g) => [g.sourceStoryId, g]));
  const counts = data?.meta?.counts;
  const totalAll = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : null;
  // Tab "Tạm gỡ" chỉ hiện khi có truyện bị tạm gỡ (hoặc đang chọn) để thanh lọc gọn
  const tabs = FILTERS.filter((f) => f.value !== "suspended" || counts?.suspended > 0 || filter === "suspended").map((f) => {
    const n = f.value === "all" ? totalAll : counts?.[f.value];
    return { value: f.value, label: n == null ? f.label : `${f.label} (${n})` };
  });
  const [shelfStory, setShelfStory] = useState(null);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl">Sáng tác truyện</h1>
          <p className="mt-1 text-navy/60">Truyện ba mẹ tạo riêng cho bé — AI viết giúp hoặc tự viết.</p>
        </div>
        <Link to={ROUTES.PARENT.STUDIO_NEW} className="btn-primary">
          <Plus size={18} /> Tạo truyện mới
        </Link>
      </div>

      {isLoading && (
        <div className="grid place-items-center py-16">
          <Loader2 size={32} className="animate-spin text-primary" />
        </div>
      )}
      {error && <p className="card p-6 text-danger">{error.message}</p>}

      {(filter !== "all" || totalAll > 0) && <SegmentedControl value={filter} onChange={setFilter} items={tabs} label="Lọc truyện theo trạng thái" />}

      {!isLoading && !error && stories.length === 0 && filter !== "all" && (
        <div className="card p-8 text-center text-navy/60">{EMPTY_FILTER[filter]}</div>
      )}

      {!isLoading && !error && stories.length === 0 && filter === "all" && (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <BookOpen size={40} className="text-primary" />
          <h2 className="text-xl">Chưa có truyện nào</h2>
          <p className="text-navy/60">Bắt đầu bằng một bài học và chuyện thật ở nhà của bé.</p>
          <Link to={ROUTES.PARENT.STUDIO_NEW} className="btn-primary mt-2">
            <Plus size={18} /> Tạo truyện đầu tiên
          </Link>
        </div>
      )}

      <ul className={`space-y-3 transition-opacity ${isPlaceholderData ? "opacity-60" : ""}`}>
        {stories.map((story) => {
          const status = statusOf(story);
          const pub = PUBLICATION[story.publication?.state] ?? PUBLICATION.private;
          const day = dateOf(story);
          const sale = saleOf.get(story.id);
          return (
            <li key={story.id} className={`card flex${sale?.latestLive ? " ring-2 ring-secondary/40" : ""} flex-wrap items-center gap-3 p-5 transition hover:-translate-y-0.5 hover:shadow-mid sm:flex-nowrap`}>
              <Link to={ROUTES.PARENT.studioStory(story.id)} className="flex min-w-0 flex-1 items-center gap-4">
                <StoryCover cover={coverOf(story)} title={story.title} size="sm" className="h-20 w-20 shrink-0 rounded-2xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <CaselTag competency={story.topic?.competency} className="bg-secondary-tint" short />
                    <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${status.tone}`}>{status.label}</span>
                    <span title={pub.hint} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${pub.tone}`}>
                      <pub.icon size={12} aria-hidden="true" /> {pub.label}
                    </span>
                  </div>
                  <h2 className="truncate text-lg">{story.title}</h2>
                  {sale && (
                    <p className="text-sm font-semibold text-secondary-dark">
                      Bán với tên “{sale.title}”{sale.liveCount > 0 && ` · ${sale.liveCount} phiên bản đang bán`}
                    </p>
                  )}
                  <p className="flex items-center gap-1 text-sm text-navy/60">
                    {story.mode === "manual" ? <PenLine size={14} /> : <Bot size={14} />}
                    {story.mode === "manual" ? "Tự viết" : `AI viết giúp · ${STORY_LENGTH_LABELS[story.length]}`} ·{" "}
                    {story.pageCount} trang · {story.checkpointCount} điểm dừng
                  </p>
                  {day.iso && (
                    <p className="flex items-center gap-1 text-xs text-navy/55">
                      <CalendarDays size={13} aria-hidden="true" /> {day.label}: {formatDay(day.iso)}
                    </p>
                  )}
                </div>
                <ChevronRight className="shrink-0 text-navy/40" />
              </Link>
              {/* Chỉ truyện đã hoàn tất mới đưa vào tủ sách được; hộp tự báo nếu giọng đọc chưa xong. */}
              {sale?.latestLive && !sale.pending && (
                <Button variant="primary" size="sm" icon={RefreshCw} to={ROUTES.PARENT.sellingUpdate(sale.latestLive.id)} className="w-full shrink-0 sm:w-auto">
                  Cập nhật phiên bản
                </Button>
              )}
              {sale?.pending && sale.latestLive && (
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-navy-tint px-3 py-1.5 text-xs font-bold text-navy/70">
                  <Clock size={13} /> {versionLabel(sale.pending.versionNo)} chờ duyệt
                </span>
              )}
              {story.reviewedAt && (
                <Button variant="secondary" size="sm" icon={BookPlus} onClick={() => setShelfStory(story)} className="w-full shrink-0 sm:w-auto">
                  Thêm vào tủ sách
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      <ShelfDialog storyId={shelfStory?.id} title={shelfStory?.title} onClose={() => setShelfStory(null)} />
    </div>
  );
}

export default StudioPage;
