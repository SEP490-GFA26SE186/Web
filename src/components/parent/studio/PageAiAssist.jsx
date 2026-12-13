import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Sparkles, X } from "lucide-react";
import { useBuyRewritePack, useRewritePage, useRewriteQuota } from "../../../hooks/useStudio";
import { ROUTES } from "../../../constants/routes";
import { toast } from "../../../stores/toastStore";
import { ConfirmDialog } from "../../ui";

const MAX = 300;
const EXAMPLES = "VD: cho bé xin lỗi bạn sớm hơn · thêm chi tiết trời mưa ngoài sân · viết ngắn lại";

/**
 * "Nhờ AI sửa trang này" (truyện AI): phụ huynh gõ yêu cầu → AI trả gợi ý, đổ vào ô soạn thảo (chưa lưu);
 * AI từ chối thì hiện lý do. 5 lượt miễn phí / ngày, hết thì mua thêm gói lượt bằng credit (dùng tới hết ngày).
 */
function PageAiAssist({ storyId, pageId, currentText, disabled, onSuggest, onClose, fieldClass }) {
  const [instruction, setInstruction] = useState("");
  const [refusal, setRefusal] = useState(null);
  const [confirmBuy, setConfirmBuy] = useState(false);
  const [needCredit, setNeedCredit] = useState(false);
  const quota = useRewriteQuota(true);
  const rewrite = useRewritePage(storyId);
  const buy = useBuyRewritePack();

  const q = quota.data;
  const outOfTurns = q && q.remaining <= 0;
  const busy = disabled || rewrite.isPending;

  const submit = () => {
    setRefusal(null);
    rewrite.mutate(
      { pageId, instruction: instruction.trim(), currentText },
      {
        onSuccess: (data) => {
          if (data.status === "refused") {
            setRefusal(data.reason);
            return;
          }
          onSuggest(data.text);
          setInstruction("");
          toast.success("AI đã gợi ý chữ mới — ba mẹ xem lại rồi bấm “Lưu trang” nhé");
        },
        onError: (err) => toast.error(err.errors?.[0]?.message || err.message),
      },
    );
  };

  const buyPack = () =>
    buy.mutate(undefined, {
      onSuccess: () => {
        setConfirmBuy(false);
        setNeedCredit(false);
        toast.success("Đã mua thêm lượt nhờ AI sửa");
      },
      onError: (err) => {
        setConfirmBuy(false);
        if (err.status === 402) setNeedCredit(true);
        toast.error(err.message);
      },
    });

  return (
    <div className="space-y-3 rounded-2xl border-[1.5px] border-secondary/30 bg-secondary/5 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-bold text-navy">
          <Sparkles size={16} className="text-secondary" /> Ba mẹ muốn sửa trang này thế nào?
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-navy/45 transition hover:bg-white hover:text-navy"
        >
          <X size={15} />
        </button>
      </div>

      {outOfTurns ? (
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-navy/70">Ba mẹ đã dùng hết lượt nhờ AI sửa hôm nay.</p>
          <button
            type="button"
            onClick={() => setConfirmBuy(true)}
            disabled={buy.isPending}
            className="btn-primary disabled:opacity-60"
          >
            {buy.isPending && <Loader2 size={16} className="animate-spin" />}
            Mua thêm {q.packSize} lượt · {q.packCost} credit
          </button>
          {needCredit && (
            <p className="text-navy/60">
              Không đủ credit.{" "}
              <Link to={ROUTES.PARENT.BILLING} className="font-semibold text-primary-dark underline">
                Mua gói credit
              </Link>
            </p>
          )}
        </div>
      ) : (
        <>
          <textarea
            value={instruction}
            onChange={(e) => setInstruction(e.target.value.slice(0, MAX))}
            disabled={busy}
            rows={2}
            placeholder={EXAMPLES}
            className={fieldClass}
          />
          {refusal && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
              AI chưa sửa theo yêu cầu này: {refusal}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-navy/55">
              {q ? `Còn ${q.remaining} lượt hôm nay` : quota.isLoading ? "Đang tải số lượt…" : ""}
              {" · "}
              {instruction.length}/{MAX}
            </span>
            <button
              type="button"
              onClick={submit}
              disabled={busy || !instruction.trim() || !q}
              className="btn-primary disabled:opacity-60"
            >
              {rewrite.isPending ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              {rewrite.isPending ? "AI đang viết…" : "Viết lại"}
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmBuy}
        onClose={() => setConfirmBuy(false)}
        onConfirm={buyPack}
        loading={buy.isPending}
        tone="warning"
        title={q ? `Mua thêm ${q.packSize} lượt nhờ AI sửa?` : "Mua thêm lượt?"}
        description={
          q
            ? `Trừ ${q.packCost} credit. Lượt mua thêm dùng tới hết hôm nay (0 giờ), không cộng sang hôm sau và không hoàn lại.`
            : ""
        }
        confirmLabel="Mua lượt"
      />
    </div>
  );
}

export default PageAiAssist;
