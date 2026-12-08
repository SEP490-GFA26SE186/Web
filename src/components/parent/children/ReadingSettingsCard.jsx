import { Loader2, Mic } from "lucide-react";
import { useUpdateChild } from "../../../hooks/useChildProfile";
import { toast } from "../../../stores/toastStore";
import VoicePicker from "../studio/VoicePicker";
import SectionCard from "./SectionCard";

/**
 * Giọng đọc gợi ý của bé (child_profiles.preferred_voice): truyện mới có bé là nhân vật chính tự dùng giọng này
 * (ba mẹ vẫn đổi được khi tạo truyện / trong trang chỉnh sửa). Truyện đã tạo giữ giọng của nó.
 */
function ReadingSettingsCard({ child }) {
  const update = useUpdateChild(child.id);
  const current = child.preferredVoice ?? null;

  const choose = (voice) => {
    if (voice === current) return;
    update.mutate(
      { preferredVoice: voice },
      {
        onSuccess: () => toast.success(`Đã lưu giọng đọc cho ${child.name} ✨`),
        onError: (err) => toast.error(err.message),
      },
    );
  };

  return (
    <SectionCard
      icon={Mic}
      tone="teal"
      title="Giọng đọc"
      subtitle={`Giọng gợi ý cho truyện mới có ${child.name} là nhân vật chính`}
      action={update.isPending && <Loader2 size={18} className="animate-spin text-primary" />}
    >
      <VoicePicker
        value={current}
        onChange={choose}
        disabled={update.isPending}
        defaultOption="Giọng mặc định"
        defaultHint="Giọng chung của StoryWeaver"
      />
    </SectionCard>
  );
}

export default ReadingSettingsCard;
