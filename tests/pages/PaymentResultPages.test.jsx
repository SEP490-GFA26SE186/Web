// F-11 / F-12: trang ket qua sau khi payOS tra ve (trang thai that lay tu BE, khong tin URL)
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult, renderPage } from "../helpers/render";

let order = null;
let calledWith;
vi.mock("../../src/hooks/useBilling", () => ({
  useOrder: (id) => {
    calledWith = id;
    return queryResult(order);
  },
}));
const { default: BillingResultPage } = await import("../../src/pages/parent/billing/BillingResultPage");
const { default: PurchaseResultPage } = await import("../../src/pages/parent/marketplace/PurchaseResultPage");

const planOrder = (status) => ({ id: "o1", status, totalVnd: 49000, items: [{ plan: { name: "Gói Gia đình (tháng)" } }] });
const storyOrder = (status) => ({ id: "o2", status, totalVnd: 70000, items: [{ listing: { id: "l1", title: "Bạn nhỏ đi học vẽ" } }] });

beforeEach(() => {
  order = null;
  calledWith = undefined;
});

describe("BillingResultPage (mua goi)", () => {
  it("doc orderId tu URL va hoi BE", () => {
    order = planOrder("paid");
    renderPage(<BillingResultPage />, { route: "/parent/billing/result?orderId=o1" });
    expect(calledWith).toBe("o1");
  });

  it.each([
    ["paid", "Thanh toán thành công", /credit đã được cộng/],
    ["pending", "Đang chờ xác nhận thanh toán", /xác nhận trong ít phút/],
    ["cancelled", "Đã huỷ thanh toán", /Gói hiện tại không thay đổi/],
    ["expired", "Đơn đã hết hạn", /Gói hiện tại không thay đổi/],
    ["failed", "Đơn đã hết hạn", /Gói hiện tại không thay đổi/],
  ])("don %s -> '%s'", (status, title, text) => {
    order = planOrder(status);
    renderPage(<BillingResultPage />, { route: "/parent/billing/result?orderId=o1&cancelled=1" });
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByText(/Gói Gia đình \(tháng\) • 49\.000đ/)).toBeInTheDocument();
  });

  it("URL co cancelled=1 nhung BE bao paid -> van la thanh cong (khong tin tham so URL)", () => {
    order = planOrder("paid");
    renderPage(<BillingResultPage />, { route: "/parent/billing/result?orderId=o1&cancelled=1" });
    expect(screen.getByRole("heading", { name: "Thanh toán thành công" })).toBeInTheDocument();
  });
});

describe("PurchaseResultPage (mua truyen)", () => {
  it("da thanh toan -> 'Mua truyen thanh cong', nut dua len gia sach", () => {
    order = storyOrder("paid");
    renderPage(<PurchaseResultPage />, { route: "/parent/marketplace/result?orderId=o2" });
    expect(screen.getByRole("heading", { name: "Mua truyện thành công" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đưa lên giá sách cho bé/ })).toBeInTheDocument();
  });

  it("huy -> 'Da huy thanh toan', nut ve Cho truyen", () => {
    order = storyOrder("cancelled");
    renderPage(<PurchaseResultPage />, { route: "/parent/marketplace/result?orderId=o2" });
    expect(screen.getByRole("heading", { name: "Đã huỷ thanh toán" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Về Chợ truyện/ })).toBeInTheDocument();
  });

  it("dang cho -> 'Dang cho xac nhan thanh toan'", () => {
    order = storyOrder("pending");
    renderPage(<PurchaseResultPage />, { route: "/parent/marketplace/result?orderId=o2" });
    expect(screen.getByRole("heading", { name: "Đang chờ xác nhận thanh toán" })).toBeInTheDocument();
  });
});
