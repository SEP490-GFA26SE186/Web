import { BookPlus, Loader2, Lock } from "lucide-react";
import { useShelfStatus, useToggleShelf } from "../../../hooks/useStudio";
import { toast } from "../../../stores/toastStore";
import ShelfChildList from "./ShelfChildList";

const REASON = {
  not_reviewed: "Bấm hoàn tất truyện trước khi đưa lên giá sách.",
  narration_incomplete: "Đợi giọng đọc tạo xong (hoặc thử lại giọng đọc) rồi mới đưa lên giá sách được.",
};

/**
 * Nội dung chọn bé để đưa truyện lên / bỏ khỏi giá sách. Chỉ mở khi truyện "sẵn sàng cho trẻ"
 * (story.readiness từ BE). Dùng trong ShelfPanel (trang sửa truyện) và ShelfDialog (danh sách sáng tác).
 */
export function ShelfBody({ story }) {
  const ready = story.readiness?.ready;
  const { data, isLoading } = useShelfStatus(story.id, { enabled: !!story.reviewedAt });
  const toggle = useToggleShelf(story.id);
  if (!story.reviewedAt) return <p className="text-sm text-navy/65">{REASON.not_reviewed}</p>;

  const onToggle = (child) =>
    toggle.mutate(
      { childId: child.childId, add: !child.inBookshelf },
      {
        onSuccess: () => toast.success(child.inBookshelf ? `Đã bỏ khỏi giá sách của ${child.name}` : `Đã đưa lên giá sách của ${child.name}`),
        onError: (err) => toast.error(err.message),
      },
    );

  if (!ready) {
    return (
      <p className="flex items-start gap-2 text-sm text-navy/65">
        <Lock size={16} className="mt-0.5 shrink-0" /> {REASON[story.readiness?.reason] ?? "Truyện chưa sẵn sàng cho bé đọc."}
      </p>
    );
  }
  if (isLoading) return <Loader2 size={20} className="animate-spin text-primary" />;
  if (!data?.children?.length) return <p className="text-sm text-navy/65">Ba mẹ chưa thêm hồ sơ bé nào.</p>;
  return <ShelfChildList kids={data.children} busyId={toggle.isPending ? toggle.variables?.childId : null} onToggle={onToggle} />;
}

// Thẻ "Giá sách của bé" trong trang sửa truyện (chỉ hiện khi đã hoàn tất).
function ShelfPanel({ story }) {
  if (!story.reviewedAt) return null;
  return (
    <div className="card space-y-3 p-5">
      <h2 className="flex items-center gap-2 text-lg">
        <BookPlus size={22} className="text-primary" /> Giá sách của bé
      </h2>
      <ShelfBody story={story} />
    </div>
  );
}

export default ShelfPanel;
