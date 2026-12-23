// Chuỗi phiên bản bán truyện (BE 2026-12-23): v1 ← v2 ← v3… qua previousListingId; các phiên bản bán song song,
// mỗi bản là một sản phẩm riêng. Ban bị yêu cầu sửa / từ chối nằm cạnh bản gửi lại (cùng previousListingId).

const PENDING = ["submitted", "in_review"];
const RETURNED = ["changes_requested", "rejected"];

/**
 * listings (GET /listings/mine, có versionNo) → mảng nhóm theo truyện:
 * { key, versions (mới → cũ), rows (versions bỏ các lần bị trả về đã được thay), latestLive, pending, returned, title, sourceStoryId, sourceStoryTitle }.
 * Nhóm xếp theo lần gửi gần nhất.
 */
export function groupListingChains(listings = []) {
  const byId = new Map(listings.map((l) => [l.id, l]));
  const rootOf = (l) => {
    let cur = l;
    for (let i = 0; i < 50 && cur.previousListingId && byId.has(cur.previousListingId); i += 1) cur = byId.get(cur.previousListingId);
    return cur.id;
  };
  const groups = new Map();
  for (const l of listings) {
    const key = rootOf(l);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(l);
  }
  const time = (l) => new Date(l.submittedAt ?? 0).getTime();
  return [...groups.entries()]
    .map(([key, versions]) => {
      versions.sort((a, b) => (b.versionNo ?? 1) - (a.versionNo ?? 1) || time(b) - time(a));
      const lives = versions.filter((v) => v.status === "published");
      const latestLive = lives[0] ?? null;
      const pending = versions.find((v) => PENDING.includes(v.status)) ?? null;
      // Bản bị trả về mới nhất, chỉ tính khi chưa có bản gửi lại / bản mới hơn sau nó.
      const newest = versions[0];
      const returned = newest && RETURNED.includes(newest.status) ? newest : null;
      const head = latestLive ?? newest;
      // Dong hien tren the: bo cac lan bi tra ve da co lan gui lai / ban duoc duyet sau do (chi la lich su)
      const rows = versions.filter((v) => !RETURNED.includes(v.status) || v === returned);
      return {
        key,
        versions,
        rows,
        latestLive,
        pending,
        returned,
        title: head.title,
        cover: head.cover,
        sourceStoryId: versions.find((v) => v.sourceStoryId)?.sourceStoryId ?? null,
        sourceStoryTitle: versions.find((v) => v.sourceStoryTitle)?.sourceStoryTitle ?? null,
        liveCount: lives.length,
        lastAt: Math.max(...versions.map(time)),
      };
    })
    .sort((a, b) => b.lastAt - a.lastAt);
}

/** Chữ "Phiên bản N" (bản gốc vẫn gọi Phiên bản 1 khi đã có bản mới). */
export const versionLabel = (n) => `Phiên bản ${n ?? 1}`;
