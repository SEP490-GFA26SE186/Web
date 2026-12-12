import { useState } from "react";
import { Loader2 } from "lucide-react";
import Modal from "../../common/Modal";
import { useRequestRefund } from "../../../hooks/useBilling";
import { toast } from "../../../stores/toastStore";
import { formatNumber } from "../../../utils/format";
import { formatDate } from "./refundMeta";

/** Hộp yêu cầu hoàn tiền một truyện đã mua (trong thời hạn). item: mục của GET /payments/orders. */
function RefundModal({ item, open, onClose }) {
  const [reason, setReason] = useState("");
  const send = useRequestRefund();
  if (!item) return null;

  const submit = (e) => {
    e.preventDefault();
    if (reason.trim().length < 10) return toast.error("Ba mẹ ghi lý do ít nhất 10 ký tự nhé");
    send.mutate(
      { itemId: item.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success("Đã gửi yêu cầu hoàn tiền. Quản trị viên sẽ chuyển trả vào tài khoản đã thanh toán.");
          setReason("");
          onClose();
        },
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Yêu cầu hoàn tiền"
      description={`Truyện “${item.title}” · ${formatNumber(item.unitPriceVnd)}đ · hạn đến ${formatDate(item.deadline)}`}
      size="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="rounded-full bg-surface px-5 py-2.5 text-sm font-semibold hover:bg-outline">
            Hủy
          </button>
          <button type="submit" form={`refund-${item.id}`} disabled={send.isPending} className="btn-primary px-5 py-2.5 text-sm">
            {send.isPending && <Loader2 size={16} className="animate-spin" />} Gửi yêu cầu
          </button>
        </>
      }
    >
      <form id={`refund-${item.id}`} onSubmit={submit} className="space-y-3">
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Lý do hoàn tiền (ít nhất 10 ký tự)"
          aria-label="Lý do hoàn tiền"
          className="w-full resize-none rounded-2xl border-[1.5px] border-outline px-4 py-2.5 text-sm"
        />
        <p className="text-sm text-navy/65">
          Khi được duyệt, quản trị viên chuyển trả vào tài khoản ngân hàng đã thanh toán và truyện sẽ rời khỏi tủ sách của bé.
        </p>
      </form>
    </Modal>
  );
}

export default RefundModal;
