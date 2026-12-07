import { Loader2 } from "lucide-react";
import Modal from "../../common/Modal";
import { useStory } from "../../../hooks/useStudio";
import { ShelfBody } from "./ShelfPanel";

// Hộp "Thêm vào giá sách" mở từ danh sách sáng tác. Tải chi tiết truyện để biết readiness (giọng đọc xong chưa);
// useStory tự tải lại mỗi 5 s khi giọng đọc còn đang tạo nên hộp tự mở khoá khi xong.
function ShelfDialog({ storyId, title, onClose }) {
  const { data: story, isLoading, error } = useStory(storyId);
  return (
    <Modal open={!!storyId} onClose={onClose} title="Thêm vào giá sách" description={title}>
      {isLoading ? (
        <Loader2 size={20} className="animate-spin text-primary" />
      ) : error ? (
        <p className="text-sm text-danger">{error.message}</p>
      ) : (
        <ShelfBody story={story} />
      )}
    </Modal>
  );
}

export default ShelfDialog;
