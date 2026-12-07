// F-03: khung trang thai AI viet truyen
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import GenerationPanel from "../../../src/components/parent/studio/GenerationPanel";

describe("GenerationPanel", () => {
  it("dang viet -> hien 'Cu Weaver dang viet truyen', khong co nut", () => {
    render(<GenerationPanel busy generation={{ status: "processing" }} neverGenerated={false} onStart={() => {}} />);
    expect(screen.getByRole("heading", { name: "Cú Weaver đang viết truyện…" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("chua viet lan nao -> nut 'Cho AI viet truyen' kem gia credit, bam goi onStart", async () => {
    const onStart = vi.fn();
    render(<GenerationPanel busy={false} generation={null} neverGenerated cost={2} onStart={onStart} />);
    expect(screen.getByRole("heading", { name: "Truyện đang chờ AI viết" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Cho AI viết truyện.*2 credit/ }));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it("AI loi -> bao loi cua BE + credit da hoan, nut 'Cho AI viet lai'", () => {
    render(<GenerationPanel busy={false} generation={{ status: "failed", errorMessage: "AI quá tải." }} neverGenerated={false} onStart={() => {}} />);
    expect(screen.getByRole("heading", { name: "AI chưa viết được truyện" })).toBeInTheDocument();
    expect(screen.getByText(/AI quá tải\. Credit của lần này đã được hoàn lại\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cho AI viết lại/ })).toBeInTheDocument();
  });

  it("bi chan (blocked) cung tinh la loi; thieu credit -> hien loi khi bat dau", () => {
    render(<GenerationPanel busy={false} generation={{ status: "blocked" }} neverGenerated={false} startError="Ba mẹ không đủ credit để AI viết truyện." onStart={() => {}} />);
    expect(screen.getByText(/Có lỗi xảy ra\./)).toBeInTheDocument();
    expect(screen.getByText("Ba mẹ không đủ credit để AI viết truyện.")).toBeInTheDocument();
  });

  it("da viet xong -> khong render gi", () => {
    const { container } = render(<GenerationPanel busy={false} generation={{ status: "completed" }} neverGenerated={false} onStart={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("dang gui yeu cau -> nut bi khoa", () => {
    render(<GenerationPanel busy={false} generation={null} neverGenerated starting onStart={() => {}} />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});
