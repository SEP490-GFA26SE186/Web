import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Flag, MoreHorizontal, Star, Store, Undo2 } from "lucide-react";
import RefundModal from "../billing/RefundModal";
import { refundState } from "../billing/refundMeta";
import { ReportListingModal } from "../marketplace/ReportListingButton";
import { ROUTES } from "../../../constants/routes";
import { purchaseByListing, useMyOrders } from "../../../hooks/useBilling";
import { cn } from "../../ui";

const itemClass = "flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition hover:bg-surface";

/**
 * Menu ⋯ trên thẻ truyện mua từ Chợ (Tủ sách): xem trên Chợ, đánh giá, hoàn tiền (theo GET /payments/orders),
 * báo cáo. story.market = { listingId, reported } từ BE; truyện ba mẹ tạo không có menu.
 */
function StoryMarketMenu({ story, className }) {
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState(null); // "refund" | "report"
  const ref = useRef(null);
  const listingId = story.market?.listingId;
  const { data } = useMyOrders({ enabled: !!listingId });
  const purchase = listingId ? purchaseByListing(data).get(listingId) : null;
  const refund = refundState(purchase?.item);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!listingId) return null;
  const pick = (m) => {
    setOpen(false);
    setModal(m);
  };

  return (
    <div ref={ref} className={className ?? "relative"}>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Thêm thao tác"
        className={cn("grid h-8 w-8 place-items-center rounded-full bg-white/90 text-navy shadow-low backdrop-blur transition hover:bg-white", open && "bg-white")}
      >
        <MoreHorizontal size={18} />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-72 origin-top-right animate-pop-in rounded-2xl bg-white p-1.5 shadow-[0_0_0_1px_rgba(30,41,59,0.06),var(--shadow-high)]">
          <Link role="menuitem" to={ROUTES.PARENT.marketplaceListing(listingId)} className={itemClass}>
            <Store size={16} className="mt-0.5 shrink-0 text-navy/60" /> Xem trên Chợ truyện
          </Link>
          <Link role="menuitem" to={`${ROUTES.PARENT.marketplaceListing(listingId)}#reviews`} className={itemClass}>
            <Star size={16} className="mt-0.5 shrink-0 text-navy/60" /> Đánh giá truyện
          </Link>
          {refund?.key === "open" ? (
            <button role="menuitem" type="button" onClick={() => pick("refund")} className={itemClass}>
              <Undo2 size={16} className="mt-0.5 shrink-0 text-primary-dark" />
              <span>
                <span className="block font-semibold">Yêu cầu hoàn tiền</span>
                <span className="block text-xs text-navy/60">{refund.label}</span>
              </span>
            </button>
          ) : (
            refund &&
            refund.key !== "none" && (
              <Link role="menuitem" to={ROUTES.PARENT.ORDERS} className={cn(itemClass, "text-navy/60")}>
                <Undo2 size={16} className="mt-0.5 shrink-0" />
                <span>
                  <span className="block">Hoàn tiền</span>
                  <span className="block text-xs">{refund.label}</span>
                </span>
              </Link>
            )
          )}
          <div className="my-1 border-t border-outline" />
          {story.market.reported ? (
            <p className={cn(itemClass, "cursor-default text-navy/50 hover:bg-transparent")}>
              <Flag size={16} className="mt-0.5 shrink-0" /> Đã báo cáo · đang xem xét
            </p>
          ) : (
            <button role="menuitem" type="button" onClick={() => pick("report")} className={cn(itemClass, "text-danger hover:bg-danger-tint")}>
              <Flag size={16} className="mt-0.5 shrink-0" /> Báo cáo nội dung không phù hợp
            </button>
          )}
        </div>
      )}

      <RefundModal item={purchase?.item} open={modal === "refund"} onClose={() => setModal(null)} />
      <ReportListingModal listingId={listingId} title={story.title} owned open={modal === "report"} onClose={() => setModal(null)} />
    </div>
  );
}

export default StoryMarketMenu;
