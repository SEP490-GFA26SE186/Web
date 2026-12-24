import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Bot, Check, ChevronRight, FileText, Loader2, ShieldCheck, ShoppingCart, Star, Store, Type, Undo2, Volume2 } from "lucide-react";
import RefundModal from "../../../components/parent/billing/RefundModal";
import { refundState } from "../../../components/parent/billing/refundMeta";
import CaselTag from "../../../components/parent/library/CaselTag";
import { coverOf, getCompetency, getOriginLabel } from "../../../components/parent/library/storyMeta";
import StoryCover from "../../../components/parent/StoryCover";
import ListingReviews from "../../../components/parent/marketplace/ListingReviews";
import ReportListingButton from "../../../components/parent/marketplace/ReportListingButton";
import ShelfChildList from "../../../components/parent/studio/ShelfChildList";
import { ROUTES } from "../../../constants/routes";
import { purchaseByListing, useMyOrders } from "../../../hooks/useBilling";
import { useCheckoutListing, useListing } from "../../../hooks/useMarketplace";
import { useShelfStatus, useToggleShelf } from "../../../hooks/useStudio";
import { toast } from "../../../stores/toastStore";
import { formatListingPrice, formatNumber } from "../../../utils/format";

/** Truyện đã mua (có phí): trạng thái hoàn tiền + nút mở hộp yêu cầu khi còn hạn. */
function OwnedRefund({ listingId }) {
  const [open, setOpen] = useState(false);
  const { data } = useMyOrders();
  const item = purchaseByListing(data).get(listingId)?.item;
  const state = refundState(item);
  if (!state || state.key === "none") return null;
  if (state.key !== "open") {
    return (
      <Link to={ROUTES.PARENT.ORDERS} className="text-sm text-navy/60 hover:underline">
        Hoàn tiền: {state.label}
      </Link>
    );
  }
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-outline px-4 py-2 text-sm font-bold text-navy/80 transition hover:border-primary hover:text-primary-dark">
        <Undo2 size={15} /> Hoàn tiền <span className="font-normal text-navy/55">({state.label})</span>
      </button>
      <RefundModal item={item} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Truyện đã có: đưa vào tủ sách của từng bé (bản đăng bán dùng nguyên trạng, tên chung). */
function OwnedShelf({ storyId }) {
  const { data, isLoading } = useShelfStatus(storyId);
  const toggle = useToggleShelf(storyId);
  if (isLoading) return <Loader2 size={20} className="animate-spin text-primary" />;
  if (!data?.children?.length) return <p className="text-sm text-navy/60">Ba mẹ thêm hồ sơ bé để đưa truyện vào tủ sách.</p>;
  return (
    <ShelfChildList
      kids={data.children}
      busyId={toggle.isPending ? toggle.variables?.childId : null}
      onToggle={(c) =>
        toggle.mutate(
          { childId: c.childId, add: !c.inBookshelf },
          { onSuccess: () => toast.success(c.inBookshelf ? `Đã bỏ khỏi tủ sách của ${c.name}` : `Đã đưa vào tủ sách của ${c.name}`), onError: (e) => toast.error(e.message) },
        )
      }
    />
  );
}

// Chi tiết truyện đang bán: xem trước trang đầu, mua qua payOS (0đ nhận ngay), rồi đưa vào tủ sách.
function ListingDetailPage() {
  const { listingId } = useParams();
  const { data: l, isLoading, error } = useListing(listingId);
  const checkout = useCheckoutListing();

  if (isLoading) return <Loader2 size={32} className="animate-spin text-primary" />;
  if (error) return <p className="card p-6 text-danger">{error.message}</p>;

  const free = Number(l.priceVnd) === 0;
  const buy = () =>
    checkout.mutate(l.id, {
      onSuccess: ({ checkoutUrl }) => {
        if (checkoutUrl) window.location.assign(checkoutUrl);
        else toast.success("Đã nhận truyện — đưa vào tủ sách cho bé nhé!");
      },
      onError: (e) => toast.error(e.message),
    });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to={ROUTES.PARENT.MARKETPLACE} className="group inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-sm font-semibold text-navy/60 transition hover:text-primary-dark">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" /> Chợ truyện
      </Link>
      <article className="card space-y-4 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <StoryCover cover={coverOf(l)} title={l.title} className="aspect-square w-full shrink-0 rounded-2xl shadow-low sm:w-48" />
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <CaselTag competency={getCompetency(l)} className="bg-secondary-tint" />
              {l.topic && <span className="tag-eq">{l.topic.ageMin}–{l.topic.ageMax} tuổi</span>}
              {l.hasAiContent && (
                <span className="tag-theme">
                  <Bot size={12} /> AI hỗ trợ
                </span>
              )}
              <span className={l.hasNarration ? "tag-eq" : "tag-theme"}>
                {l.hasNarration ? <Volume2 size={12} /> : <Type size={12} />} {l.hasNarration ? "Có giọng đọc" : "Chỉ có chữ — ba mẹ đọc cùng bé"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-3xl">
                {l.title}
                {(l.versionNo > 1 || l.latestVersion) && (
                  <span className="ml-3 inline-block rounded-full bg-primary-tint px-3 py-1 align-middle text-sm font-bold text-primary-dark">Phiên bản {l.versionNo}</span>
                )}
              </h1>
              {!l.isMine && <ReportListingButton listing={l} />}
            </div>
            {l.description && <p className="text-navy/70">{l.description}</p>}
            {(l.latestVersion || l.previousVersion) && (
              <div className="flex flex-wrap gap-2 text-sm">
                {l.latestVersion && (
                  <Link to={ROUTES.PARENT.marketplaceListing(l.latestVersion.id)} className="inline-flex items-center gap-1 rounded-full bg-primary-tint px-3 py-1.5 font-bold text-primary-dark hover:underline">
                    Đã có Phiên bản {l.latestVersion.versionNo} mới hơn <ChevronRight size={15} />
                  </Link>
                )}
                {l.previousVersion && (
                  <Link to={ROUTES.PARENT.marketplaceListing(l.previousVersion.id)} className="inline-flex items-center gap-1 rounded-full bg-navy-tint px-3 py-1.5 font-semibold text-navy/80 hover:underline">
                    <ArrowLeft size={15} /> Phiên bản {l.previousVersion.versionNo} (bản trước)
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-navy/60">
          <span>{getOriginLabel(l)}</span>
          <span className="flex items-center gap-1">
            <FileText size={14} /> {l.totalPages} trang • {l.checkpointCount} điểm dừng
          </span>
          <span className="flex items-center gap-1">
            <ShoppingCart size={14} /> {formatNumber(l.purchaseCount)} lượt mua
          </span>
        </p>
        <Link
          to={ROUTES.PARENT.marketplaceSeller(l.seller.id)}
          className="group flex items-center gap-3 rounded-2xl border border-outline bg-surface/60 p-4 transition hover:border-primary/50 hover:bg-primary-tint/40"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-tint text-primary-dark">
            <Store size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-navy/55">Người bán</span>
            <span className="block truncate font-display text-lg font-bold">{l.seller.displayName}</span>
            <span className="flex flex-wrap items-center gap-x-3 text-xs text-navy/60">
              <span className="flex items-center gap-1">
                <Star size={12} className="fill-amber-400 text-amber-400" />
                {l.seller.ratingAvg == null ? "Chưa có đánh giá" : `${Number(l.seller.ratingAvg).toFixed(1)} / 5`}
              </span>
              <span>{formatNumber(l.seller.totalSales ?? 0)} lượt bán</span>
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-bold text-primary-dark shadow-low transition group-hover:bg-primary group-hover:text-white">
            Xem hồ sơ <ChevronRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        {l.preview && (
          <blockquote className="rounded-card bg-surface p-4 text-navy/80">
            <p className="mb-1 text-xs font-bold tracking-wide text-navy/50 uppercase">Trang 1</p>
            {l.preview}
          </blockquote>
        )}
        <p className="flex items-start gap-2 text-sm text-navy/60">
          <ShieldCheck size={18} className="shrink-0 text-secondary" /> Chuyên gia sư phạm đã đọc và duyệt từng trang. Truyện dùng tên nhân vật chung, có thể đọc ngay trong tủ sách của bé.
        </p>

        {l.isMine ? (
          <p className="font-semibold text-navy/60">Đây là truyện ba mẹ đăng bán.</p>
        ) : l.owned ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1 font-bold text-secondary-dark">
                <Check size={18} /> Ba mẹ đã có {l.versionNo > 1 || l.latestVersion ? `phiên bản ${l.versionNo} của truyện này` : "truyện này"}
              </p>
              {!free && <OwnedRefund listingId={l.id} />}
            </div>
            <OwnedShelf storyId={l.publishedStoryId} />
          </div>
        ) : (
          <button type="button" onClick={buy} disabled={checkout.isPending} className="btn-primary w-full px-8 py-3.5 text-lg sm:w-auto">
            {checkout.isPending ? <Loader2 size={20} className="animate-spin" /> : <ShoppingCart size={20} />}
            {free ? "Nhận miễn phí" : `Mua ${formatListingPrice(l.priceVnd)}`}
          </button>
        )}
      </article>
      <ListingReviews listing={l} />
    </div>
  );
}

export default ListingDetailPage;
