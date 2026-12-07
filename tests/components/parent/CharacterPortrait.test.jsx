// F-01: chan dung AI cua nhan vat (trang thai ve, loi bo loc, nut ve / ve lai)
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mutationResult, queryResult } from "../../helpers/render";

const mutate = vi.fn();
let pending = false;
vi.mock("../../../src/hooks/useStudio", () => ({
  useAiPricing: () => queryResult({ images: { characterPortrait: 1, scene: 1, maxScenes: 4 } }),
  useGeneratePortrait: () => mutationResult({ mutate, isPending: pending, variables: pending ? "c1" : undefined }),
}));

const { default: CharacterPortrait } = await import("../../../src/components/parent/CharacterPortrait");
const base = { id: "c1", name: "Bà Tư", appearance: "Tóc bạc, đeo kính", portraitStatus: "none", portraitImageUrl: null };

beforeEach(() => {
  mutate.mockReset();
  pending = false;
});

describe("CharacterPortrait", () => {
  it("chua co chan dung -> nut 'Tao chan dung AI · 1 credit', bam goi API ve", async () => {
    render(<CharacterPortrait character={base} />);
    expect(screen.getByText("Chưa có chân dung AI")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Tạo chân dung AI.*1 credit/ }));
    expect(mutate).toHaveBeenCalledWith("c1", expect.any(Object));
  });

  it("dang ve (queued / generating) -> vong xoay, an nut", () => {
    render(<CharacterPortrait character={{ ...base, portraitStatus: "generating" }} />);
    expect(screen.getByText(/AI đang vẽ chân dung/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("bi bo loc chan -> huong dan sua mo ta, credit da hoan", () => {
    render(<CharacterPortrait character={{ ...base, portraitStatus: "failed", portraitFailure: "blocked" }} />);
    expect(screen.getByText(/Bộ lọc ảnh không nhận mô tả này \(credit đã hoàn\)/)).toBeInTheDocument();
  });

  it("loi tam thoi -> bao ve lai, credit da hoan", () => {
    render(<CharacterPortrait character={{ ...base, portraitStatus: "failed", portraitFailure: "error" }} />);
    expect(screen.getByText(/lỗi tạm thời, credit đã hoàn lại/)).toBeInTheDocument();
  });

  it("da co chan dung -> hien anh, nut doi thanh 'Ve lai'", () => {
    render(<CharacterPortrait character={{ ...base, portraitStatus: "ready", portraitImageUrl: "https://x/p.png" }} />);
    expect(screen.getByRole("img", { name: "Chân dung Bà Tư" })).toHaveAttribute("src", "https://x/p.png");
    expect(screen.getByRole("button", { name: /Vẽ lại/ })).toBeInTheDocument();
  });

  it("chua co mo ta ngoai hinh -> nut bi khoa", () => {
    render(<CharacterPortrait character={{ ...base, appearance: "  " }} />);
    expect(screen.getByRole("button", { name: /Tạo chân dung AI/ })).toBeDisabled();
  });
});
