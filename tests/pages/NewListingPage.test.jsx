// F-08: form dang ban — kiem gia (0 / 5.000-500.000, boi 1.000) va ten nhan vat (tuy chon) truoc khi goi API
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult, renderPage } from "../helpers/render";

const createListing = vi.fn(async () => ({}));
vi.mock("../../src/services/sellingService", () => ({
  createListing: (b) => createListing(b),
  createListingVersion: vi.fn(),
  getMyListings: async () => [],
}));
vi.mock("../../src/hooks/useStudio", () => ({
  useStory: () =>
    queryResult({ id: "st1", title: "Bin đi học vẽ", reviewedAt: "2026-12-06", characters: [{ token: "{NV1}", name: "Bin", isMain: true }] }),
}));
const { default: NewListingPage } = await import("../../src/pages/parent/selling/NewListingPage");

const open = () => renderPage(<NewListingPage />, { route: "/parent/selling/new?storyId=st1" });
async function fill({ price, free = false }) {
  await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện khi đăng bán"), "Bạn nhỏ đi học vẽ");
  await userEvent.type(screen.getByLabelText("Tên khi đăng bán cho Bin"), "Bé Mây");
  if (free) await userEvent.click(screen.getByRole("switch", { name: "Miễn phí" }));
  else if (price !== undefined) await userEvent.type(screen.getByPlaceholderText("Nhập giá bán (đồng)"), String(price));
  // Submit thang form: bo qua kiem tra HTML (min/max/step) de kiem lop kiem tra JS phia sau
  fireEvent.submit(screen.getByRole("button", { name: /Gửi chuyên gia duyệt/ }).closest("form"));
}

beforeEach(() => createListing.mockClear());

describe("NewListingPage", () => {
  it("o gia co rang buoc HTML: bat buoc, 5.000-500.000, buoc 1.000", () => {
    open();
    const input = screen.getByPlaceholderText("Nhập giá bán (đồng)");
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("min", "5000");
    expect(input).toHaveAttribute("max", "500000");
    expect(input).toHaveAttribute("step", "1000");
  });

  it("gia 4.000d (duoi muc toi thieu) -> bao loi, khong goi API", async () => {
    open();
    await fill({ price: 4000 });
    expect(screen.getByText("Giá từ 5.000đ đến 500.000đ, hoặc chọn Miễn phí.")).toBeInTheDocument();
    expect(createListing).not.toHaveBeenCalled();
  });

  it("gia 501.000d (vuot muc toi da) -> bao loi", async () => {
    open();
    await fill({ price: 501000 });
    expect(screen.getByText("Giá từ 5.000đ đến 500.000đ, hoặc chọn Miễn phí.")).toBeInTheDocument();
  });

  it("gia 5.500d (khong boi 1.000) -> bao loi", async () => {
    open();
    await fill({ price: 5500 });
    expect(screen.getByText("Giá phải là bội số của 1.000đ.")).toBeInTheDocument();
    expect(createListing).not.toHaveBeenCalled();
  });

  it("de trong gia -> bao nhap gia bang so", async () => {
    open();
    await fill({});
    expect(screen.getByText("Nhập giá bằng số (đồng).")).toBeInTheDocument();
  });

  it("gia 50.000d hop le -> gui storyId, gia, ten da doi theo token", async () => {
    open();
    await fill({ price: 50000 });
    expect(createListing).toHaveBeenCalledWith(
      expect.objectContaining({ storyId: "st1", title: "Bạn nhỏ đi học vẽ", priceVnd: 50000, aliases: [{ token: "{NV1}", aliasName: "Bé Mây" }] }),
    );
  });

  it("bo trong ten nhan vat -> khong gui alias (BE giu ten goc)", async () => {
    open();
    expect(screen.getByLabelText("Tên khi đăng bán cho Bin")).not.toBeRequired();
    await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện khi đăng bán"), "Bin đi học vẽ");
    await userEvent.type(screen.getByPlaceholderText("Nhập giá bán (đồng)"), "20000");
    fireEvent.submit(screen.getByRole("button", { name: /Gửi chuyên gia duyệt/ }).closest("form"));
    await vi.waitFor(() => expect(createListing).toHaveBeenCalledWith(expect.objectContaining({ title: "Bin đi học vẽ", aliases: [] })));
  });

  it.each([5000, 500000])("gia bien %i d hop le -> goi API", async (price) => {
    open();
    await fill({ price });
    expect(createListing).toHaveBeenCalledWith(expect.objectContaining({ priceVnd: price }));
  });

  it("bat Mien phi -> an o gia, gui priceVnd 0", async () => {
    open();
    await fill({ free: true });
    expect(screen.queryByPlaceholderText("Nhập giá bán (đồng)")).toBeNull();
    expect(createListing).toHaveBeenCalledWith(expect.objectContaining({ priceVnd: 0 }));
  });
});
