import { useState } from "react";
import { Loader2, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { fillNames } from "../../../utils/storyNames";
import { Badge } from "../../ui";
import SaveBar from "./SaveBar";
import PageAiAssist from "./PageAiAssist";

export const fieldClass =
  "w-full rounded-2xl border-[1.5px] border-outline bg-white px-4 py-3 outline-none transition placeholder:text-navy/40 focus:border-secondary focus:ring-[3px] focus:ring-secondary/15 disabled:bg-surface";

const wordCount = (text) => text.trim().split(/\s+/).filter(Boolean).length;

/**
 * Sửa chữ một trang. Hiện tên thật thay token; lưu gửi chữ có tên, BE tự đổi lại thành token.
 * Truyện AI (`storyId` có giá trị): nút "Nhờ AI sửa trang này", "Khôi phục bản AI", và dòng nhắc khi trang
 * ngay trước điểm dừng đã khác nhiều so với bản AI (`page.drift`).
 */
function PageEditor({ page, characters, disabled, gap, warning, onSave, saving, onDelete, deleting, storyId }) {
  const original = fillNames(page.contentText, characters);
  const [text, setText] = useState(original);
  const [assistOpen, setAssistOpen] = useState(false);
  const dirty = text !== original;
  const aiText = page.aiOriginalText ? fillNames(page.aiOriginalText, characters) : null;
  const canRestore = !!storyId && aiText != null && aiText !== text;

  return (
    <article
      id={`page-${page.id}`}
      className={`card space-y-3 p-5 ${gap ? "border-danger ring-2 ring-danger/20" : ""}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base">
          Trang {page.pageOrder}
          {dirty && (
            <Badge tone="primary" size="sm">
              Chưa lưu
            </Badge>
          )}
        </h3>
        <div className="flex items-center gap-2 text-xs font-semibold text-navy/55">
          {page.origin === "ai" && <span className="tag-theme">AI viết</span>}
          {page.origin === "ai_edited" && <span className="tag-theme">AI viết, ba mẹ sửa</span>}
          <span>{wordCount(text)} tiếng</span>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={disabled || deleting}
              aria-label={`Xóa trang ${page.pageOrder}`}
              title={`Xóa trang ${page.pageOrder}`}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-navy/45 transition hover:bg-danger-tint hover:text-danger disabled:pointer-events-none disabled:opacity-40"
            >
              {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
            </button>
          )}
        </div>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={disabled}
        rows={5}
        placeholder="Viết lời kể cho trang này…"
        className={fieldClass}
      />
      {gap && <p className="text-sm font-semibold text-danger">{gap}</p>}
      {!gap && warning && <p className="text-sm font-semibold text-amber-700">{warning}</p>}
      {!gap && !warning && page.drift && !dirty && (
        <p className="text-sm font-semibold text-amber-700">
          Trang này đã khác nhiều so với bản AI viết, câu hỏi sau trang có thể không còn khớp. Ba mẹ có thể nhờ AI sửa lại
          cho khớp.
        </p>
      )}
      {storyId && (assistOpen ? (
        <PageAiAssist
          storyId={storyId}
          pageId={page.id}
          currentText={text}
          disabled={disabled || saving}
          onSuggest={setText}
          onClose={() => setAssistOpen(false)}
          fieldClass={fieldClass}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAssistOpen(true)}
            disabled={disabled || !text.trim()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] border-secondary/40 px-3 py-1.5 text-sm font-semibold text-secondary-dark transition hover:bg-secondary/10 disabled:pointer-events-none disabled:opacity-50"
          >
            <Sparkles size={15} /> Nhờ AI sửa trang này
          </button>
          {canRestore && (
            <button
              type="button"
              onClick={() => setText(aiText)}
              disabled={disabled}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-navy/60 transition hover:bg-surface hover:text-navy disabled:pointer-events-none disabled:opacity-50"
            >
              <RotateCcw size={15} /> Khôi phục bản AI
            </button>
          )}
        </div>
      ))}
      <SaveBar dirty={dirty} saving={saving} disabled={disabled} onSave={() => onSave(text)} onReset={() => setText(original)} label="Lưu trang" />
    </article>
  );
}

export default PageEditor;
