import { useState } from "react";
import { DIFF_STATUS } from "../../../constants/moderation";
import { fillNames } from "../../../utils/storyNames";
import { wordDiff } from "../../../utils/wordDiff";

/** Tô phần chữ bị xoá (đỏ, gạch) / thêm (xanh). */
export function DiffText({ before, after, side }) {
  return (
    <p className="whitespace-pre-line leading-relaxed">
      {wordDiff(before, after).map((part, i) => {
        if (part.type === "same") return <span key={i}>{part.text}</span>;
        if (side === "before" && part.type === "del") return <del key={i} className="rounded bg-danger-tint text-danger">{part.text}</del>;
        if (side === "after" && part.type === "ins") return <ins key={i} className="rounded bg-secondary-tint font-semibold text-secondary-dark no-underline">{part.text}</ins>;
        return null;
      })}
    </p>
  );
}

/** Một trang trong danh sách so sánh: nhãn trạng thái + (mở ra) bản cũ cạnh bản mới. */
function DiffPageRow({ page, newText, characters, beforeLabel, afterLabel, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const s = DIFF_STATUS[page.status];
  const before = fillNames(page.previousText, characters);
  const after = fillNames(newText, characters);
  const order = page.pageOrder ?? page.previousPageOrder;
  return (
    <li className="border-t border-outline first:border-t-0">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface">
        <b className="w-20 shrink-0">Trang {order}</b>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.tone}`}>{s.label}</span>
        {page.checkpointChanged && <span className="rounded-full bg-navy-tint px-2.5 py-0.5 text-xs font-bold text-navy">Đổi điểm dừng</span>}
        <span className="min-w-0 flex-1 truncate text-sm text-navy/60">{page.status === "removed" ? before : after}</span>
        <span className="text-sm font-semibold text-primary-dark">{open ? "Thu gọn" : page.status === "edited" ? "So sánh" : "Xem"}</span>
      </button>
      {open && (
        <div className="grid gap-3 px-5 pb-4 sm:grid-cols-2">
          {page.status !== "added" && (
            <div className="rounded-2xl border border-outline bg-white p-4">
              <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-navy/60">{beforeLabel}</p>
              {page.status === "edited" ? <DiffText before={before} after={after} side="before" /> : <p className="whitespace-pre-line leading-relaxed">{before}</p>}
            </div>
          )}
          {page.status !== "removed" && (
            <div className="rounded-2xl border-2 border-primary/30 bg-white p-4">
              <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-primary-dark">{afterLabel}</p>
              {page.status === "edited" ? <DiffText before={before} after={after} side="after" /> : <p className="whitespace-pre-line leading-relaxed">{after}</p>}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export default DiffPageRow;
