// Bao cao truyen dang ban tren Cho
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "../../helpers/render";

const reportListing = vi.fn();
vi.mock("../../../src/services/marketplaceService", () => ({ reportListing: (...a) => reportListing(...a) }));
const { default: ReportListingButton } = await import("../../../src/components/parent/marketplace/ReportListingButton");
const listing = { id: "l1", title: "Bạn nhỏ", owned: true };

beforeEach(() => {
  reportListing.mockReset().mockResolvedValue({});
});

describe("ReportListingButton", () => {
  it("chua chon loai van de -> khong goi API", async () => {
    renderPage(<ReportListingButton listing={listing} />);
    await userEvent.click(screen.getByRole("button", { name: "Báo cáo" }));
    await userEvent.click(screen.getByRole("button", { name: "Gửi báo cáo" }));
    expect(reportListing).not.toHaveBeenCalled();
  });

  it("chon loai + mo ta -> gui dung noi dung, dong hop", async () => {
    renderPage(<ReportListingButton listing={listing} />);
    await userEvent.click(screen.getByRole("button", { name: "Báo cáo" }));
    await userEvent.click(screen.getByLabelText("Gây sợ hãi"));
    await userEvent.type(screen.getByLabelText("Mô tả thêm"), "  Trang 3 đáng sợ ");
    await userEvent.click(screen.getByRole("button", { name: "Gửi báo cáo" }));
    await vi.waitFor(() => expect(reportListing).toHaveBeenCalledWith("l1", { category: "scary", description: "Trang 3 đáng sợ" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("da bao cao (409) -> dong hop; listing.myReport -> hien trang thai thay cho nut", async () => {
    reportListing.mockRejectedValue(Object.assign(new Error("Đã báo cáo"), { status: 409 }));
    const { unmount } = renderPage(<ReportListingButton listing={listing} />);
    await userEvent.click(screen.getByRole("button", { name: "Báo cáo" }));
    await userEvent.click(screen.getByLabelText("Khác"));
    await userEvent.click(screen.getByRole("button", { name: "Gửi báo cáo" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    unmount();
    renderPage(<ReportListingButton listing={{ ...listing, myReport: { status: "open" } }} />);
    expect(screen.getByText(/Đã báo cáo · đang xem xét/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
