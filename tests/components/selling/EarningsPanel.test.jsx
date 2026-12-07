// F-13: doanh thu nguoi ban — so du, tai khoan ngan hang, rut tien, lich su yeu cau
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "../../helpers/render";

const get = vi.fn();
const post = vi.fn();
const del = vi.fn();
vi.mock("../../../src/services/api", () => ({
  default: { get: (...a) => get(...a), post: (...a) => post(...a), delete: (...a) => del(...a), put: vi.fn() },
  getErrorMessage: (e) => e?.message ?? "Lỗi",
}));
const toastError = vi.fn();
vi.mock("../../../src/stores/toastStore", () => ({ toast: { success: vi.fn(), error: (m) => toastError(m) } }));
const { default: EarningsPanel } = await import("../../../src/components/parent/selling/EarningsPanel");

const wrap = (data) => ({ data: { data } });
const earnings = (o = {}) => ({
  balance: { pendingVnd: 56000, availableVnd: 0, lockedVnd: 0 },
  bank: { bankName: "MB Bank", accountNumber: "0123456789", accountHolder: "NGUYEN VAN A" },
  withdrawals: [],
  minWithdrawalVnd: 50000,
  holdDays: 3,
  sellerShareRate: 0.8,
  ...o,
});

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  del.mockReset();
  toastError.mockReset();
});

describe("EarningsPanel", () => {
  it("hien ty le chia, so ngay giu va 3 o so du", async () => {
    get.mockResolvedValue(wrap(earnings({ balance: { pendingVnd: 56000, availableVnd: 12000, lockedVnd: 50000 } })));
    renderPage(<EarningsPanel />);
    expect(await screen.findByText(/nhận 80% giá bán.*giữ 3 ngày/)).toBeInTheDocument();
    expect(screen.getByText("56.000đ")).toBeInTheDocument();
    expect(screen.getByText("12.000đ")).toBeInTheDocument();
    expect(screen.getByText("50.000đ")).toBeInTheDocument();
  });

  it("so du rut duoc duoi muc toi thieu -> nut Rut tien bi khoa", async () => {
    get.mockResolvedValue(wrap(earnings()));
    renderPage(<EarningsPanel />);
    expect(await screen.findByRole("button", { name: /Rút tiền/ })).toBeDisabled();
    expect(screen.getByText(/tối thiểu 50\.000đ/)).toBeInTheDocument();
  });

  it("chua khai tai khoan -> hien form ngan hang, khong co form rut", async () => {
    get.mockResolvedValue(wrap(earnings({ bank: null })));
    renderPage(<EarningsPanel />);
    expect(await screen.findByRole("textbox", { name: "Số tài khoản" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Rút tiền/ })).toBeNull();
  });

  it("du tien -> rut 50.000d goi POST /sellers/me/withdrawals voi amountVnd", async () => {
    get.mockResolvedValue(wrap(earnings({ balance: { pendingVnd: 0, availableVnd: 56000, lockedVnd: 0 } })));
    post.mockResolvedValue(wrap({}));
    renderPage(<EarningsPanel />);
    const input = await screen.findByRole("spinbutton");
    expect(input).toHaveAttribute("min", "50000");
    expect(input).toHaveAttribute("max", "56000");
    await userEvent.type(input, "50000");
    await userEvent.click(screen.getByRole("button", { name: /Rút tiền/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/sellers/me/withdrawals", { amountVnd: 50000 }));
  });

  it("BE tu choi (vd vua doi tai khoan) -> hien loi cua BE", async () => {
    get.mockResolvedValue(wrap(earnings({ balance: { pendingVnd: 0, availableVnd: 56000, lockedVnd: 0 } })));
    post.mockRejectedValue(new Error("Vừa đổi tài khoản nhận tiền, 24 giờ sau mới rút được."));
    renderPage(<EarningsPanel />);
    await userEvent.type(await screen.findByRole("spinbutton"), "50000");
    await userEvent.click(screen.getByRole("button", { name: /Rút tiền/ }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Vừa đổi tài khoản nhận tiền, 24 giờ sau mới rút được."));
  });

  it("lich su: nhan trang thai, ly do tu choi; chi yeu cau 'requested' moi huy duoc", async () => {
    get.mockResolvedValue(
      wrap(
        earnings({
          withdrawals: [
            { id: "w1", amountVnd: 50000, status: "requested", createdAt: "2026-12-06T03:00:00Z" },
            { id: "w2", amountVnd: 60000, status: "rejected", rejectReason: "Sai tên chủ tài khoản", createdAt: "2026-12-05T03:00:00Z" },
            { id: "w3", amountVnd: 70000, status: "paid", createdAt: "2026-12-04T03:00:00Z" },
          ],
        }),
      ),
    );
    del.mockResolvedValue(wrap({}));
    renderPage(<EarningsPanel />);
    expect(await screen.findByText("Chờ chuyển khoản")).toBeInTheDocument();
    expect(screen.getByText("Bị từ chối")).toBeInTheDocument();
    expect(screen.getByText(/Sai tên chủ tài khoản/)).toBeInTheDocument();
    expect(screen.getByText("Đã chuyển")).toBeInTheDocument();
    const cancels = screen.getAllByRole("button", { name: /Huỷ/ });
    expect(cancels).toHaveLength(1);
    await userEvent.click(cancels[0]);
    await waitFor(() => expect(del).toHaveBeenCalledWith("/sellers/me/withdrawals/w1"));
  });
});
