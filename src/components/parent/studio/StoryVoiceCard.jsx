import { useState } from "react";
import { Mic } from "lucide-react";
import { useSetStoryVoice } from "../../../hooks/useStudio";
import { voiceLabel } from "../../../constants/voices";
import { toast } from "../../../stores/toastStore";
import { ConfirmDialog } from "../../ui";
import VoicePicker from "./VoicePicker";
import { narrationState } from "./narrationState";

/**
 * Giọng đọc của truyện riêng (PUT /stories/:id/voice). Truyện đã hoàn tất → đổi giọng sẽ đọc lại cả truyện
 * (vài phút, không tốn credit), trong lúc đó bé tạm chưa đọc được → hỏi lại trước. Đang tạo giọng đọc thì khoá.
 */
function StoryVoiceCard({ story, disabled }) {
  const setVoice = useSetStoryVoice(story.id);
  const [pending, setPending] = useState(undefined); // mã giọng chờ xác nhận
  const working = narrationState(story)?.phase === "working";
  const current = story.voice ?? null;

  const apply = (voice) =>
    setVoice.mutate(voice, {
      onSuccess: () =>
        toast.success(story.reviewedAt ? "Đã đổi giọng — đang đọc lại truyện bằng giọng mới" : `Đã chọn ${voiceLabel(voice).toLowerCase()}`),
      onError: (err) => toast.error(err.status === 409 ? "Giọng đọc đang được tạo, ba mẹ đợi xong rồi đổi nhé" : err.message),
      onSettled: () => setPending(undefined),
    });

  const choose = (voice) => {
    if (voice === current) return;
    if (story.reviewedAt) return setPending(voice);
    apply(voice);
  };

  return (
    <section className="card space-y-4 p-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg">
          <Mic size={20} className="text-primary" /> Giọng đọc
        </h2>
        <p className="mt-1 text-sm text-navy/60">
          {working
            ? "Đang tạo giọng đọc — đổi giọng được sau khi đọc xong."
            : "Chọn giọng kể truyện cho bé. Đổi giọng sau khi hoàn tất sẽ đọc lại cả truyện (không tốn credit)."}
        </p>
      </div>
      <VoicePicker
        value={current}
        onChange={choose}
        disabled={disabled || working || setVoice.isPending}
        defaultOption="Giọng mặc định"
        defaultHint="Giọng chung của StoryWeaver"
      />
      <ConfirmDialog
        open={pending !== undefined}
        title="Đổi giọng đọc?"
        description={`Truyện sẽ được đọc lại toàn bộ bằng ${voiceLabel(pending).toLowerCase()}, mất vài phút. Trong lúc đó bé tạm chưa nghe được truyện này.`}
        confirmLabel="Đổi giọng"
        tone="warning"
        loading={setVoice.isPending}
        onConfirm={() => apply(pending)}
        onClose={() => setPending(undefined)}
      />
    </section>
  );
}

export default StoryVoiceCard;
