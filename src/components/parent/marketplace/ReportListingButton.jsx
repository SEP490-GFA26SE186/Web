import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flag, Loader2 } from "lucide-react";
import Modal from "../../common/Modal";
import { REPORT_CATEGORIES } from "../../../constants/moderation";
import { reportListing } from "../../../services/marketplaceService";
import { toast } from "../../../stores/toastStore";

/**
 * Hộp báo cáo truyện đang bán (mỗi phụ huynh một lần / truyện). Báo cáo của người đã mua mới tính vào ngưỡng
 * tự tạm gỡ chờ chuyên gia sư phạm xem lại. Dùng ở Chợ truyện và menu ⋯ ở Tủ sách.
 */
export function ReportListingModal({ listingId, title, owned, open, onClose }) {
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const queryClient = useQueryClient();
  const report = useMutation({ mutationFn: (body) => reportListing(listingId, body) });
  const done = () => {
    queryClient.invalidateQueries({ queryKey: ["marketplace", "listing", listingId] });
    queryClient.invalidateQueries({ queryKey: ["children"] }); // tủ sách: market.reported
    onClose();
  };

  const submit = (e) => {
    e.preventDefault();
    if (!category) return toast.error("Ba mẹ chọn loại vấn đề giúp nhé");
    report.mutate(
      { category, description: description.trim() || undefined },
      {
        onSuccess: () => {
          toast.success("Cảm ơn ba mẹ! Chuyên gia sư phạm sẽ xem lại truyện này.");
          done();
        },
        onError: (err) => {
          toast.error(err.message);
          if (err.status === 409) done();
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title ? `Báo cáo “${title}”` : "Báo cáo truyện"}
      description="Thông tin của ba mẹ không được gửi cho người bán."
      size="max-w-md"
      footer={
        <>
          <button type="button" onClick={onClose} className="rounded-full bg-surface px-5 py-2.5 text-sm font-semibold hover:bg-outline">
            Hủy
          </button>
          <button type="submit" form={`report-${listingId}`} disabled={report.isPending} className="inline-flex items-center gap-1.5 rounded-full bg-danger px-5 py-2.5 text-sm font-bold text-white hover:bg-danger-dark disabled:opacity-70">
            {report.isPending && <Loader2 size={16} className="animate-spin" />} Gửi báo cáo
          </button>
        </>
      }
    >
      <form id={`report-${listingId}`} onSubmit={submit} className="space-y-3">
        <p className="rounded-2xl bg-surface px-4 py-2.5 text-sm text-navy/70">
          {owned
            ? "Ba mẹ đã mua truyện này nên báo cáo được tính ngay. Khi nhiều phụ huynh đã mua cùng báo cáo, truyện tự tạm gỡ chờ chuyên gia xem lại."
            : "Báo cáo được chuyên gia xem xét. Chỉ báo cáo của phụ huynh đã mua mới được tính để tự tạm gỡ truyện."}
        </p>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-1.5 text-sm font-semibold">Vấn đề là gì?</legend>
          {Object.entries(REPORT_CATEGORIES).map(([value, label]) => (
            <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-2xl border-[1.5px] px-3 py-2 text-sm ${category === value ? "border-danger bg-danger-tint" : "border-outline"}`}>
              <input type="radio" name="category" value={value} checked={category === value} onChange={() => setCategory(value)} />
              {label}
            </label>
          ))}
        </fieldset>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={category === "plagiarism" ? "Truyện gốc là truyện nào? (tên, đường dẫn nếu có)" : "Mô tả thêm vấn đề (không bắt buộc)"}
          aria-label="Mô tả thêm"
          className="w-full resize-none rounded-2xl border-[1.5px] border-outline px-4 py-2.5 text-sm"
        />
      </form>
    </Modal>
  );
}

/** Nút "Báo cáo" có viền đặt cạnh tên truyện; đã báo cáo (myReport từ BE) thì hiện trạng thái, giữ qua tải lại. */
function ReportListingButton({ listing }) {
  const [open, setOpen] = useState(false);
  if (listing.myReport) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold text-navy/60">
        <Flag size={14} /> Đã báo cáo{listing.myReport.status === "open" ? " · đang xem xét" : ""}
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-danger/40 px-3 py-1.5 text-sm font-bold text-danger transition hover:bg-danger-tint"
      >
        <Flag size={14} /> Báo cáo
      </button>
      <ReportListingModal listingId={listing.id} title={listing.title} owned={listing.owned} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export default ReportListingButton;
