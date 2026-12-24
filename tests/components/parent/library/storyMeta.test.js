import { describe, expect, it } from "vitest";
import { getCompetency, getOriginLabel } from "../../../../src/components/parent/library/storyMeta";

describe("storyMeta: nhan nguon goc + nang luc theo loi vao", () => {
  const topic = { entry: "topic", topic: { title: "Con sợ bóng tối", competency: "self_awareness" }, competency: "self_awareness" };
  const family = {
    entry: "family",
    topic: null,
    primarySkill: { name: "Nhận biết cảm xúc", competency: "self_management" },
    competency: "self_management",
  };
  const familyNoScore = { entry: "family", topic: null, primarySkill: null, competency: null };
  const custom = { entry: "handwritten", topic: null, primarySkill: null, competency: null };

  it("chuyen mau: Chuyen mau + nang luc cua chuyen mau", () => {
    expect(getOriginLabel(topic)).toBe("Chuyện mẫu: Con sợ bóng tối");
    expect(getCompetency(topic)).toBe("self_awareness");
  });

  it("ke chuyen nha minh: ky nang chinh, khong ghi Truyen tu viet", () => {
    expect(getOriginLabel(family)).toBe("Kỹ năng: Nhận biết cảm xúc");
    expect(getCompetency(family)).toBe("self_management");
    expect(getOriginLabel(familyNoScore)).toBe("Kể chuyện nhà mình");
    expect(getCompetency(familyNoScore)).toBeNull();
  });

  it("tu viet: Truyen tu viet, khong co nang luc", () => {
    expect(getOriginLabel(custom)).toBe("Truyện tự viết");
    expect(getCompetency(custom)).toBeNull();
  });
});
