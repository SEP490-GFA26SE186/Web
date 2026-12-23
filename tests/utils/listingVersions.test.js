import { describe, expect, it } from "vitest";
import { groupListingChains } from "../../src/utils/listingVersions";
import { wordDiff } from "../../src/utils/wordDiff";

const l = (id, over = {}) => ({ id, title: "Bé đi chơi", status: "published", previousListingId: null, versionNo: 1, submittedAt: "2026-12-01", ...over });

describe("groupListingChains", () => {
  it("gom v1 ← v2 ← v3 thành một nhóm, mới nhất trước", () => {
    const groups = groupListingChains([
      l("a"),
      l("b", { previousListingId: "a", versionNo: 2, submittedAt: "2026-12-10" }),
      l("c", { previousListingId: "b", versionNo: 3, status: "submitted", submittedAt: "2026-12-20" }),
      l("x", { title: "Truyện khác" }),
    ]);
    expect(groups).toHaveLength(2);
    const g = groups[0];
    expect(g.versions.map((v) => v.id)).toEqual(["c", "b", "a"]);
    expect(g.latestLive.id).toBe("b");
    expect(g.pending.id).toBe("c");
    expect(g.returned).toBeNull();
    expect(g.liveCount).toBe(2);
  });

  it("bản mới nhất bị yêu cầu sửa → returned; gửi lại rồi thì không còn", () => {
    const back = l("b", { previousListingId: "a", versionNo: 2, status: "changes_requested", submittedAt: "2026-12-10" });
    expect(groupListingChains([l("a"), back])[0].returned.id).toBe("b");
    const resent = l("b2", { previousListingId: "a", versionNo: 2, status: "submitted", submittedAt: "2026-12-11" });
    const g = groupListingChains([l("a"), back, resent])[0];
    expect(g.returned).toBeNull();
    expect(g.pending.id).toBe("b2");
    expect(g.rows.map((v) => v.id)).toEqual(["b2", "a"]);
  });

  it("rows: lần bị trả về mới nhất vẫn hiện, các lần đã được thay thì ẩn", () => {
    const back1 = l("b1", { previousListingId: "a", versionNo: 2, status: "changes_requested", submittedAt: "2026-12-10" });
    const back2 = l("b2", { previousListingId: "a", versionNo: 2, status: "changes_requested", submittedAt: "2026-12-11" });
    expect(groupListingChains([l("a"), back1, back2])[0].rows.map((v) => v.id)).toEqual(["b2", "a"]);
    const ok = l("b3", { previousListingId: "a", versionNo: 2, submittedAt: "2026-12-12" });
    expect(groupListingChains([l("a"), back1, back2, ok])[0].rows.map((v) => v.id)).toEqual(["b3", "a"]);
  });
});

describe("wordDiff", () => {
  it("đánh dấu từ bị xoá và thêm", () => {
    expect(wordDiff("Su quay đi.", "Su cười tươi.")).toEqual([
      { type: "same", text: "Su " },
      { type: "del", text: "quay đi." },
      { type: "ins", text: "cười tươi." },
    ]);
  });
  it("giống hệt → một đoạn same", () => {
    expect(wordDiff("a b", "a b")).toEqual([{ type: "same", text: "a b" }]);
  });
});
