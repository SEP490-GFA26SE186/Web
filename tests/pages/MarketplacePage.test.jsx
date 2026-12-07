// F-10: cho truyen — bo loc / sap xep doi thanh tham so GET /market/listings, man trong + Xoa bo loc
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult, renderPage } from "../helpers/render";

let calls = [];
let result;
vi.mock("../../src/hooks/useMarketplace", () => ({
  useListings: (params) => {
    calls.push(params);
    return result;
  },
}));
vi.mock("../../src/hooks/useDebounce", () => ({ default: (v) => v }));
vi.mock("../../src/components/parent/marketplace/ListingCard", () => ({ default: ({ listing }) => <article>{listing.title}</article> }));
// jsdom khong co scrollIntoView (Select cuon toi lua chon dang chon)
Element.prototype.scrollIntoView ??= () => {};
const { default: MarketplacePage } = await import("../../src/pages/parent/MarketplacePage");

const page = (items, total = items.length, totalPages = 1) => queryResult({ items, pagination: { page: 1, total, totalPages } });
const last = () => calls.at(-1);
async function pick(label, option) {
  await userEvent.click(screen.getByRole("combobox", { name: new RegExp(label) }));
  await userEvent.click(screen.getByRole("option", { name: option }));
}

beforeEach(() => {
  calls = [];
  result = page([{ id: "l1", title: "Bạn nhỏ đi học vẽ" }, { id: "l2", title: "Chia sẻ đồ chơi" }], 2);
});

describe("MarketplacePage", () => {
  it("mac dinh: sap xep Ban chay, trang 1, 8 truyen/trang; hien so truyen", () => {
    renderPage(<MarketplacePage />);
    expect(last()).toMatchObject({ search: "", competency: "all", age: "all", narration: "all", sort: "best_selling", page: 1, limit: 8 });
    expect(screen.getByText("2 truyện")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("loc nang luc (tab) -> gui competency", async () => {
    renderPage(<MarketplacePage />);
    const tabs = screen.getAllByRole("tab");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.click(tabs[1]);
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(last().competency).not.toBe("all");
  });

  it.each([
    ["Miễn phí", { priceMin: 0, priceMax: 0 }],
    ["Dưới 20.000đ", { priceMin: 1, priceMax: 19999 }],
    ["20.000–50.000đ", { priceMin: 20000, priceMax: 50000 }],
    ["Trên 50.000đ", { priceMin: 50001, priceMax: undefined }],
  ])("khoang gia '%s' -> priceMin/priceMax", async (label, range) => {
    renderPage(<MarketplacePage />);
    await pick("Giá", label);
    expect(last()).toMatchObject(range);
  });

  it("do tuoi + sap xep Gia thap -> age, sort", async () => {
    renderPage(<MarketplacePage />);
    await pick("Độ tuổi", "6 tuổi");
    await pick("Sắp xếp", "Giá thấp");
    expect(last()).toMatchObject({ age: "6", sort: "price_asc", page: 1 });
  });

  it("khong co ket qua -> man trong, Xoa bo loc dua moi tham so ve mac dinh", async () => {
    result = page([], 0);
    renderPage(<MarketplacePage />);
    await userEvent.type(screen.getByRole("searchbox"), "zzzz");
    await pick("Giá", "Miễn phí");
    expect(last()).toMatchObject({ search: "zzzz", priceMin: 0 });
    const empty = screen.getByText("Chưa có truyện phù hợp với bộ lọc").parentElement;
    await userEvent.click(within(empty).getByRole("button", { name: "Xóa bộ lọc" }));
    expect(last()).toMatchObject({ search: "", competency: "all", age: "all", sort: "best_selling", priceMin: undefined });
    expect(screen.getByRole("searchbox")).toHaveValue("");
  });

  it("loi tai -> nut Thu lai goi refetch", async () => {
    const refetch = vi.fn();
    result = queryResult(undefined, { isError: true, refetch });
    renderPage(<MarketplacePage />);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(refetch).toHaveBeenCalled();
  });
});
