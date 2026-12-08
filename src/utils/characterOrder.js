/**
 * Thứ tự thẻ nhân vật khi tạo truyện (lưới đọc trái → phải, trên → dưới):
 *   1. Bé đang chọn trên header (truyện thường viết cho bé này)
 *   2. Các bé khác, theo thứ tự hồ sơ bé (`children`, tạo sớm trước)
 *   3. Nhân vật khác (ông bà, bạn, thú cưng…), tạo sớm trước
 * Không đổi mảng gốc. Nhân vật của bé đã xoá hồ sơ (không có trong `children`) xếp cuối nhóm bé.
 */
export function sortStoryCharacters(characters = [], { children = [], selectedChildId = null } = {}) {
  const childRank = new Map(children.map((c, i) => [c.id, i]));
  const rank = (c) => {
    if (!c.childId) return [2, 0];
    if (c.childId === selectedChildId) return [0, 0];
    return [1, childRank.get(c.childId) ?? children.length];
  };
  const time = (c) => (c.createdAt ? new Date(c.createdAt).getTime() : 0);
  return [...characters].sort((a, b) => {
    const [ga, ia] = rank(a);
    const [gb, ib] = rank(b);
    return ga - gb || ia - ib || time(a) - time(b) || String(a.name).localeCompare(String(b.name), "vi");
  });
}
