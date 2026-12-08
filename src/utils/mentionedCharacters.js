const norm = (s) => String(s ?? "").normalize("NFC").trim();
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Nhân vật đã lưu được nhắc tên trong lời kể (khớp nguyên tiếng, không phân biệt hoa thường), theo thứ tự
 * xuất hiện đầu tiên. Dùng để gợi ý "thêm vào truyện" cho nhân vật ba mẹ nhắc tới mà chưa chọn.
 */
export function findMentionedCharacters(text, characters = []) {
  const body = norm(text);
  if (!body) return [];
  const found = [];
  for (const c of characters) {
    const name = norm(c.name);
    if (!name) continue;
    const m = new RegExp(`(?<![\\p{L}\\p{N}])${escape(name)}(?![\\p{L}\\p{N}])`, "iu").exec(body);
    if (m) found.push({ character: c, at: m.index });
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.character);
}
