import { describe, expect, it } from "vitest";
import { findMentionedCharacters } from "../../src/utils/mentionedCharacters";

const chars = [
  { id: "bin", name: "Bin" },
  { id: "batu", name: "Bà Tư" },
  { id: "mun", name: "Mèo Mun" },
  { id: "na", name: "Na" },
];
const ids = (text) => findMentionedCharacters(text, chars).map((c) => c.id);

describe("findMentionedCharacters", () => {
  it("khớp nguyên tiếng, không phân biệt hoa thường, theo thứ tự xuất hiện", () => {
    expect(ids("Hôm qua bà tư cho Bin kẹo, mèo mun nằm cạnh.")).toEqual(["batu", "bin", "mun"]);
  });

  it("không khớp giữa tiếng / tên khác dấu", () => {
    expect(ids("Bé đi Nam Định, mua bánh Binh.")).toEqual([]);
    expect(ids("Ná cao su")).toEqual([]);
  });

  it("lời kể rỗng -> không có gì", () => {
    expect(ids("  ")).toEqual([]);
  });
});
