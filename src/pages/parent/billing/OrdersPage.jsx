import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Clock, Loader2, ReceiptText, Undo2 } from "lucide-react";
import RefundModal from "../../../components/parent/billing/RefundModal";
import { REFUND_STATUS, formatDate, refundState } from "../../../components/parent/billing/refundMeta";
import StoryCover from "../../../components/parent/StoryCover";
import { EmptyState, PageHeader, SegmentedControl, cn } from "../../../components/ui";
import { ROUTES } from "../../../constants/routes";
import { useMyOrders } from "../../../hooks/useBilling";
import { formatNumber } from "../../../utils/format";

const TABS = [
  { value: "listing", label: "Truyện đã mua" },
  { value: "plan", label: "Gói credit" },
];

/** Ba mốc của yêu cầu đang chờ: đã gửi → quản trị viên xem → chuyển trả. */
function PendingSteps({ refund }) {
  const steps = [`Đã gửi ${formatDate(refund.createdAt)}`, "Quản trị viên đang xem", "Chuyển trả vào tài khoản"];
  return (
    <ol className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      {steps.map((s, i) => (
        <li key={s} className={cn("flex items-center gap-1", i === 0 ? "font-semibold text-primary-dark" : i === 1 ? "text-navy/70" : "text-navy/45")}>
          {i === 0 ? <Check size={13} /> : i === 1 ? <Clock size={13} /> : <span className="h-1.5 w-1.5 rounded-full bg-navy/30" />}
          {s}
          {i < steps.length - 1 && <span className="ml-1 text-navy/30">→</span>}
        </li>
      ))}
    </ol>
  );
}

function StoryItem({ item, order, onRefund }) {
  const state = refundState(item);
  const st = item.refund && REFUND_STATUS[item.refund.status];
  const listingId = item.currentListingId ?? item.listingId;
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
      <StoryCover cover={item.cover ?? {}} title={item.title} className="aspect-[4/3] w-full shrink-0 rounded-2xl sm:w-28" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={ROUTES.PARENT.marketplaceListing(listingId)} className="font-bold hover:text-primary-dark hover:underline">
            {item.title}
          </Link>
          {st && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${st.tone}`}>{st.label}</span>}
        </div>
        <p className="mt-0.5 text-sm text-navy/60">
          {formatNumber(item.unitPriceVnd)}đ · mua {formatDate(order.paidAt)} · mã {order.payosOrderCode}
        </p>
        {item.refund?.status === "pending" && <PendingSteps refund={item.refund} />}
        {item.refund?.decisionNote && <p className="mt-1 text-sm text-navy/70">Quản trị viên: {item.refund.decisionNote}</p>}
        {state?.key === "expired" && <p className="mt-1 text-sm text-navy/55">{state.label} — không còn yêu cầu hoàn tiền được.</p>}
      </div>
      {state?.key === "open" && (
        <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
          <button type="button" onClick={() => onRefund(item)} className="btn-primary px-4 py-2 text-sm">
            <Undo2 size={15} /> Yêu cầu hoàn tiền
          </button>
          <span className="text-xs text-navy/60">{state.label}</span>
        </div>
      )}
    </li>
  );
}

function PlanItem({ item, order }) {
  return (
    <li className="flex flex-wrap items-center gap-2 py-3 text-sm">
      <span className="font-bold">Gói {item.title}</span>
      <span className="text-navy/60">
        {formatNumber(item.unitPriceVnd)}đ · {formatDate(order.paidAt)} · mã {order.payosOrderCode}
      </span>
      <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-navy/60">Không hoàn tiền</span>
    </li>
  );
}

// Đơn mua & hoàn tiền: truyện mua trên Chợ (hoàn trong thời hạn) và gói credit (không hoàn).
function OrdersPage() {
  const [tab, setTab] = useState("listing");
  const [refunding, setRefunding] = useState(null);
  const { data, isLoading, isError, error } = useMyOrders();
  const rows = (data?.orders ?? []).flatMap((o) => o.items.filter((i) => i.itemType === tab).map((i) => ({ item: i, order: o })));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <PageHeader
        title="Đơn mua & hoàn tiền"
        description={
          data
            ? `Truyện mua trên Chợ được yêu cầu hoàn tiền trong ${data.refundWindowDays} ngày kể từ lúc thanh toán. Gói credit không hoàn tiền.`
            : "Các khoản ba mẹ đã thanh toán."
        }
      />
      <SegmentedControl value={tab} onChange={setTab} items={TABS} label="Loại đơn" />
      <section className="card px-6 py-2">
        {isLoading ? (
          <Loader2 size={24} className="my-6 animate-spin text-primary" />
        ) : isError ? (
          <p className="py-6 text-danger">{error.message}</p>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title={tab === "listing" ? "Chưa mua truyện có phí nào" : "Chưa mua gói credit nào"}
            description={tab === "listing" ? "Truyện nhận miễn phí không có đơn thanh toán." : "Xem các gói ở trang Gói credit."}
          />
        ) : (
          <ul className="divide-y divide-outline">
            {rows.map(({ item, order }) =>
              tab === "listing" ? (
                <StoryItem key={item.id} item={item} order={order} onRefund={setRefunding} />
              ) : (
                <PlanItem key={item.id} item={item} order={order} />
              ),
            )}
          </ul>
        )}
      </section>
      <RefundModal item={refunding} open={!!refunding} onClose={() => setRefunding(null)} />
    </div>
  );
}

export default OrdersPage;
