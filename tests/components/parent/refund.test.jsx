// Hoan tien phia phu huynh: trang thai mot muc da mua + hop yeu cau hoan tien
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "../../helpers/render";
import { daysLeft, refundState } from "../../../src/components/parent/billing/refundMeta";

const request = vi.fn();
vi.mock("../../../src/hooks/useBilling", () => ({ useRequestRefund: () => ({ mutate: request, isPending: false }) }));
const { default: RefundModal } = await import("../../../src/components/parent/billing/RefundModal");

const DAY = 86_400_000;
beforeEach(() => {
  request.mockReset();
});

describe("daysLeft", () => {
  const now = Date.parse("2026-12-14T00:00:00Z");
  it.each([
    [3 * DAY, 3],
    [2 * DAY + 1, 3],
    [0, 0],
    [-DAY, 0],
  ])("con %i ms -> %i ngay", (ms, days) => expect(daysLeft(new Date(now + ms).toISOString(), now)).toBe(days));
});

describe("refundState", () => {
  it("con han -> open kem so ngay con lai", () => {
    const s = refundState({ refundable: true, deadline: new Date(Date.now() + 2 * DAY - 1000).toISOString() });
    expect(s.key).toBe("open");
    expect(s.label).toContain("Còn 2 ngày");
  });
  it("qua han -> expired; truyen mien phi / goi credit -> none", () => {
    expect(refundState({ refundable: false, reason: "expired", deadline: "2026-12-01T00:00:00Z" }).key).toBe("expired");
    expect(refundState({ refundable: false, reason: "free" }).key).toBe("none");
    expect(refundState(null)).toBeNull();
  });
  it.each([
    ["pending", "Đang chờ hoàn tiền"],
    ["approved", "Đã hoàn tiền"],
    ["rejected", "Không được hoàn"],
  ])("da gui yeu cau, trang thai %s -> %s (uu tien hon han)", (status, label) =>
    expect(refundState({ refundable: true, refund: { status } })).toEqual({ key: status, label }),
  );
});

describe("RefundModal", () => {
  const item = { id: "i1", title: "Bạn nhỏ", unitPriceVnd: 50000, deadline: "2026-12-16T00:00:00Z" };
  const onClose = vi.fn();
  const send = async (reason) => {
    renderPage(<RefundModal item={item} open onClose={onClose} />);
    await userEvent.type(screen.getByLabelText("Lý do hoàn tiền"), reason);
    await userEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
  };
  it("ly do 9 ky tu -> khong goi API", async () => {
    await send("123456789");
    expect(request).not.toHaveBeenCalled();
  });
  it("ly do 10 ky tu -> gui; xong thi dong hop", async () => {
    request.mockImplementation((_, { onSuccess }) => onSuccess());
    await send("1234567890");
    expect(request.mock.calls[0][0]).toEqual({ itemId: "i1", reason: "1234567890" });
    expect(onClose).toHaveBeenCalled();
  });
});
