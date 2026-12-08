import { describe, expect, it } from "vitest";
import { sortStoryCharacters } from "../../src/utils/characterOrder";

const children = [{ id: "kid-an" }, { id: "kid-bin" }, { id: "kid-chi" }];
const chars = [
  { id: "ba", name: "Bà", childId: null, createdAt: "2026-11-05" },
  { id: "chi", name: "Chi", childId: "kid-chi", createdAt: "2026-11-01" },
  { id: "meo", name: "Mèo", childId: null, createdAt: "2026-10-01" },
  { id: "an", name: "An", childId: "kid-an", createdAt: "2026-11-09" },
  { id: "bin", name: "Bin", childId: "kid-bin", createdAt: "2026-10-20" },
];
const ids = (list) => list.map((c) => c.id);

describe("sortStoryCharacters", () => {
  it("bé đang chọn đầu tiên, rồi các bé khác theo hồ sơ, rồi nhân vật khác tạo sớm trước", () => {
    expect(ids(sortStoryCharacters(chars, { children, selectedChildId: "kid-bin" }))).toEqual(["bin", "an", "chi", "meo", "ba"]);
  });

  it("chưa chọn bé: các bé theo thứ tự hồ sơ", () => {
    expect(ids(sortStoryCharacters(chars, { children }))).toEqual(["an", "bin", "chi", "meo", "ba"]);
  });

  it("không đổi mảng gốc; bé không còn hồ sơ xếp cuối nhóm bé", () => {
    const orphan = { id: "x", name: "X", childId: "kid-gone", createdAt: "2026-01-01" };
    const input = [...chars, orphan];
    const out = sortStoryCharacters(input, { children });
    expect(ids(out).slice(0, 4)).toEqual(["an", "bin", "chi", "x"]);
    expect(input.at(-1)).toBe(orphan);
  });
});
