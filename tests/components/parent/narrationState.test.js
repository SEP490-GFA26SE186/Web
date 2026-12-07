// F-06: trang thai giong doc quyet dinh "san sang cho tre" tren trinh sua truyen
import { describe, expect, it } from "vitest";
import { narrationState } from "../../../src/components/parent/studio/narrationState";

const story = (narration, reviewedAt = "2026-12-06T00:00:00Z") => ({ reviewedAt, narration });
const n = (o) => ({ enabled: true, total: 10, ready: 0, pending: 0, failed: 0, missing: 0, complete: false, ...o });

describe("narrationState", () => {
  it("chua hoan tat hoac tat giong doc -> null (khong hien)", () => {
    expect(narrationState(story(n({}), null))).toBeNull();
    expect(narrationState(story(n({ enabled: false })))).toBeNull();
    expect(narrationState(null)).toBeNull();
  });

  it("du giong doc -> ready 100%", () => {
    expect(narrationState(story(n({ ready: 10, complete: true })))).toMatchObject({ phase: "ready", percent: 100 });
  });

  it("con doan dang cho -> working, phan tram lam tron", () => {
    expect(narrationState(story(n({ ready: 3, pending: 7 })))).toMatchObject({ phase: "working", percent: 30 });
  });

  it("het doan cho nhung co doan loi -> failed", () => {
    expect(narrationState(story(n({ ready: 8, failed: 2 })))).toMatchObject({ phase: "failed", percent: 80 });
  });

  it("chi thieu doan da sua chu sau lan hoan tat -> stale", () => {
    expect(narrationState(story(n({ ready: 9, missing: 1 })))).toMatchObject({ phase: "stale", percent: 90 });
  });

  it("bien: total = 0 -> percent 100, khong chia cho 0", () => {
    expect(narrationState(story(n({ total: 0, missing: 0 })))).toMatchObject({ percent: 100 });
  });
});
