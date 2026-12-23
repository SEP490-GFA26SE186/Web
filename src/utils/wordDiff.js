// So sánh hai đoạn chữ theo từ (LCS) để tô phần bị xoá / thêm khi so phiên bản truyện.

// Mỗi từ mang theo khoảng trắng phía sau: "Su quay đi." → ["Su ", "quay ", "đi."].
const tokenize = (s) => (s ?? "").match(/\S+\s*|\s+/g) ?? [];

/**
 * → [{ type: "same" | "del" | "ins", text }] — các đoạn liền nhau cùng loại được gộp.
 * Khoảng trắng đi kèm từ đứng trước nên ghép lại đúng nguyên văn.
 */
export function wordDiff(before, after) {
  const a = tokenize(before);
  const b = tokenize(after);
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const out = [];
  const push = (type, text) => {
    const last = out[out.length - 1];
    if (last && last.type === type) last.text += text;
    else out.push({ type, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push("same", a[i]);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) push("del", a[i++]);
    else push("ins", b[j++]);
  }
  while (i < n) push("del", a[i++]);
  while (j < m) push("ins", b[j++]);
  return out;
}
