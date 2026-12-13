import { Link } from "react-router-dom";
import { Check, ChevronRight, Coins, Crown, Gift, Loader2, ReceiptText, Users } from "lucide-react";
import CreditHistory from "../../../components/parent/billing/CreditHistory";
import { useCheckoutPlan, usePlans } from "../../../hooks/useBilling";
import { TIER_LABELS, useParentProfile, useSubscription } from "../../../hooks/useParent";
import { useAiPricing } from "../../../hooks/useStudio";
import { AI_LENGTHS } from "../../../constants/story";
import { ROUTES } from "../../../constants/routes";
import { toast } from "../../../stores/toastStore";
import { formatNumber } from "../../../utils/format";

const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : null);

// Gói credit (BE 2026-12-07): mua một lần, credit không hết hạn, cộng dồn. Đăng ký được tặng credit một lần (gói FREE,
// chỉ hiển thị). Mua gói có phí lần đầu → tài khoản Gia đình vĩnh viễn (thêm bé, nhân vật, được đăng bán). Trả qua payOS.
function BillingPage() {
  const { data: plans = [], isLoading } = usePlans();
  const { data: sub } = useSubscription();
  const pricing = useAiPricing();
  const { creditBalance } = useParentProfile();
  const checkout = useCheckoutPlan();
  const packs = plans.filter((p) => p.kind !== "free" && p.priceVnd > 0);
  const welcome = plans.find((p) => p.kind === "free");
  const family = sub?.tier === "family";
  const balance = sub?.creditBalance ?? creditBalance;

  const buy = (plan) =>
    checkout.mutate(plan.id, {
      onSuccess: ({ checkoutUrl }) => {
        if (checkoutUrl) window.location.assign(checkoutUrl); // sang trang thanh toán payOS
      },
      onError: (err) => toast.error(err.message),
    });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl">Gói credit</h1>
        <p className="mt-1 text-navy/60">
          Mỗi truyện AI viết giúp dùng credit theo độ dài
          {pricing.data?.lengths?.length > 0 && (
            <>
              {" "}(
              {pricing.data.lengths
                .map((p) => `${AI_LENGTHS.find((l) => l.value === p.length)?.label ?? p.length} ${p.pages} trang: ${p.credits} credit`)
                .join(" · ")}
              )
            </>
          )}
          .{pricing.data?.images && ` Tranh AI: ${pricing.data.images.scene} credit mỗi cảnh, chân dung nhân vật ${pricing.data.images.characterPortrait} credit (dùng lại cho mọi truyện).`}{" "}
          Truyện tự viết không dùng credit. Credit mua theo gói, không hết hạn và cộng dồn.
        </p>
      </div>

      <div className="card flex flex-wrap items-center gap-6 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-primary-tint text-primary">
            <Crown size={24} />
          </span>
          <div>
            <p className="text-sm text-navy/60">Hạng tài khoản</p>
            <p className="font-display text-xl font-bold">{sub ? TIER_LABELS[sub.tier] : "—"}</p>
            {family && sub.familyUnlockedAt && <p className="text-sm text-navy/60">Từ {formatDate(sub.familyUnlockedAt)}, không hết hạn</p>}
            {sub && !family && <p className="text-sm text-navy/60">Mua một gói credit bất kỳ để mở tài khoản Gia đình</p>}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-secondary-tint text-secondary-dark">
            <Coins size={24} />
          </span>
          <div>
            <p className="text-sm text-navy/60">Credit còn lại</p>
            <p className="font-display text-xl font-bold">{balance ?? "—"}</p>
            <p className="text-sm text-navy/60">Không hết hạn</p>
          </div>
        </div>
        {sub?.limits && (
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-surface text-navy/70">
              <Users size={24} />
            </span>
            <div>
              <p className="text-sm text-navy/60">Giới hạn tài khoản</p>
              <p className="font-display text-xl font-bold">
                {sub.usage?.childrenCount ?? 0}/{sub.limits.maxChildren} bé · {sub.usage?.charactersCount ?? 0}/{sub.limits.maxCharacters} nhân vật
              </p>
              <p className="text-sm text-navy/60">{sub.limits.canSell ? "Được đăng bán truyện" : "Chưa đăng bán truyện"}</p>
            </div>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid place-items-center py-16">
          <Loader2 size={32} className="animate-spin text-primary" />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {packs.map((plan) => {
            const busy = checkout.isPending && checkout.variables === plan.id;
            const features = [
              `${plan.credits} credit, cộng thêm vào số credit đang có`,
              "Credit không hết hạn",
              family
                ? "Tài khoản Gia đình của ba mẹ đã được mở"
                : "Mở tài khoản Gia đình vĩnh viễn: thêm bé, thêm nhân vật, được đăng bán truyện",
            ];
            return (
              <div key={plan.id} className="card flex flex-col gap-4 p-6">
                <div>
                  <h2 className="text-xl">{plan.name}</h2>
                  <p className="mt-2 font-display text-3xl font-bold text-primary-dark">
                    {formatNumber(plan.priceVnd)}đ
                    <span className="text-base font-semibold text-navy/50"> / mua một lần</span>
                  </p>
                </div>
                <ul className="flex-1 space-y-2 text-sm">
                  {features.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <Check size={16} className="mt-0.5 shrink-0 text-secondary" /> {line}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => buy(plan)} disabled={checkout.isPending} className="btn-primary justify-center disabled:opacity-60">
                  {busy && <Loader2 size={18} className="animate-spin" />}
                  Mua gói
                </button>
              </div>
            );
          })}
          {packs.length === 0 && <p className="card p-6 text-navy/60">Hiện chưa có gói credit nào đang mở bán.</p>}
        </div>
      )}
      {welcome && (
        <p className="flex items-center gap-2 text-sm text-navy/60">
          <Gift size={16} className="text-secondary" /> Tài khoản mới được tặng {welcome.credits} credit một lần khi đăng ký.
        </p>
      )}
      <p className="text-xs text-navy/50">
        Thanh toán bằng chuyển khoản ngân hàng hoặc quét mã VietQR. Credit không quy đổi thành tiền; gói credit đã mua không huỷ và không hoàn tiền.
      </p>
      <Link to={ROUTES.PARENT.ORDERS} className="card flex items-center gap-3 p-4 transition hover:shadow-mid">
        <ReceiptText size={20} className="shrink-0 text-primary" />
        <span className="flex-1">
          <span className="block font-bold">Đơn mua & hoàn tiền</span>
          <span className="block text-sm text-navy/60">Lịch sử thanh toán; yêu cầu hoàn tiền truyện mua trên Chợ.</span>
        </span>
        <ChevronRight size={18} className="text-navy/40" />
      </Link>
      <CreditHistory />
    </div>
  );
}

export default BillingPage;
