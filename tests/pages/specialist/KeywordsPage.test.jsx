// F-05: Specialist quan ly tu khoa chan / canh bao
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "../../helpers/render";

const svc = { getKeywords: vi.fn(), addKeywords: vi.fn(), updateKeyword: vi.fn(), deleteKeyword: vi.fn() };
vi.mock("../../../src/services/keywordService", () => ({
  getKeywords: (...a) => svc.getKeywords(...a),
  addKeywords: (...a) => svc.addKeywords(...a),
  updateKeyword: (...a) => svc.updateKeyword(...a),
  deleteKeyword: (...a) => svc.deleteKeyword(...a),
}));
vi.mock("../../../src/hooks/useDebounce", () => ({ default: (v) => v }));
const toastError = vi.fn();
vi.mock("../../../src/stores/toastStore", () => ({ toast: { success: vi.fn(), error: (m) => toastError(m) } }));
const { default: KeywordsPage } = await import("../../../src/pages/specialist/KeywordsPage");

const box = () => screen.getByPlaceholderText("Mỗi dòng một từ hoặc cụm từ");

beforeEach(() => {
  Object.values(svc).forEach((f) => f.mockReset());
  svc.getKeywords.mockResolvedValue([]);
  svc.addKeywords.mockResolvedValue({ count: 1 });
  toastError.mockReset();
});

describe("KeywordsPage", () => {
  it("o trong -> nut Them bi khoa", async () => {
    renderPage(<KeywordsPage />);
    expect(screen.getByRole("button", { name: /^Thêm/ })).toBeDisabled();
  });

  it("mac dinh muc 'Chan han': them 1 tu -> addKeywords([tu], 'block'), xoa o nhap", async () => {
    renderPage(<KeywordsPage />);
    await userEvent.type(box(), "  đồ ngốc  ");
    await userEvent.click(screen.getByRole("button", { name: /^Thêm/ }));
    await waitFor(() => expect(svc.addKeywords).toHaveBeenCalledWith(["đồ ngốc"], "block"));
    await waitFor(() => expect(box()).toHaveValue(""));
  });

  it("chon 'Canh bao', nhieu dong (bo trung, bo dong trong) -> gui mot lan muc warn", async () => {
    svc.addKeywords.mockResolvedValue({ count: 2 });
    renderPage(<KeywordsPage />);
    await userEvent.click(screen.getByRole("button", { name: /Cảnh báo/ }));
    await userEvent.type(box(), "ma quỷ{enter}{enter}đánh nhau{enter}ma quỷ");
    expect(screen.getByRole("button", { name: /Thêm 2 từ/ })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: /Thêm 2 từ/ }));
    await waitFor(() => expect(svc.addKeywords).toHaveBeenCalledWith(["ma quỷ", "đánh nhau"], "warn"));
  });

  it("tu dai hon 100 ky tu -> bao loi, khong goi API", async () => {
    renderPage(<KeywordsPage />);
    await userEvent.click(box());
    await userEvent.paste("a".repeat(101));
    await userEvent.click(screen.getByRole("button", { name: /^Thêm/ }));
    expect(toastError).toHaveBeenCalledWith("Mỗi từ khoá tối đa 100 ký tự");
    expect(svc.addKeywords).not.toHaveBeenCalled();
  });

  it("tu da ton tai (409) -> hien loi cua BE", async () => {
    svc.addKeywords.mockRejectedValue(new Error("Từ khoá đã tồn tại"));
    renderPage(<KeywordsPage />);
    await userEvent.type(box(), "ngốc");
    await userEvent.click(screen.getByRole("button", { name: /^Thêm/ }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Từ khoá đã tồn tại"));
  });

  it("danh sach hien tu khoa tu BE va so luong; tim kiem gui search", async () => {
    svc.getKeywords.mockResolvedValue([
      { id: "k1", keyword: "đồ ngốc", severity: "block", isActive: true, createdAt: "2026-12-01T00:00:00Z" },
      { id: "k2", keyword: "ma quỷ", severity: "warn", isActive: true, createdAt: "2026-12-01T00:00:00Z" },
    ]);
    renderPage(<KeywordsPage />);
    expect(await screen.findByText("đồ ngốc")).toBeInTheDocument();
    expect(screen.getByText("ma quỷ")).toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Tìm từ khoá..."), "ma");
    await waitFor(() => expect(svc.getKeywords).toHaveBeenLastCalledWith({ search: "ma", severity: "all" }));
  });
});
