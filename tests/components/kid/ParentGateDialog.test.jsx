// F-17: cong ba me — nhap PIN de thoat Kid Mode
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "../../helpers/render";

const verify = vi.fn();
vi.mock("../../../src/hooks/useKid", () => ({ useExitKidMode: () => ({ mutate: verify, isPending: false }) }));
const { ParentGateDialog } = await import("../../../src/components/kid/KidDialogs");
const onUnlock = vi.fn();
const onClose = vi.fn();
const open = () => renderPage(<ParentGateDialog onClose={onClose} onUnlock={onUnlock} />);
const type = async (digits) => {
  for (const d of digits) await userEvent.click(screen.getByRole("button", { name: d }));
};
const confirm = () => screen.getByRole("button", { name: "Xác nhận" });

beforeEach(() => {
  [verify, onUnlock, onClose].forEach((f) => f.mockReset());
});

describe("ParentGateDialog", () => {
  it("bien: 3 so chua gui duoc, 4 so gui duoc; PIN dung -> tra token ba me", async () => {
    verify.mockImplementation((_, { onSuccess }) => onSuccess({ tokens: { accessToken: "a" } }));
    open();
    await type("123");
    expect(confirm()).toBeDisabled();
    await type("4");
    await userEvent.click(confirm());
    expect(verify.mock.calls[0][0]).toBe("1234");
    expect(onUnlock).toHaveBeenCalledWith({ accessToken: "a" });
  });

  it("bien: du 6 so thi tu gui", async () => {
    open();
    await type("123456");
    expect(verify).toHaveBeenCalledTimes(1);
    expect(verify.mock.calls[0][0]).toBe("123456");
  });

  it("PIN sai -> hien loi cua BE, xoa so da nhap, khong mo khoa", async () => {
    const err = { response: { status: 401, data: { message: "Mã PIN không đúng. Còn 4 lần thử." } } };
    verify.mockImplementation((_, { onError }) => onError(err));
    open();
    await type("9999");
    await userEvent.click(confirm());
    expect(screen.getByText(/Còn 4 lần thử/)).toBeInTheDocument();
    expect(confirm()).toBeDisabled();
    expect(onUnlock).not.toHaveBeenCalled();
  });

  it("phim Escape dong hop, van o Kid Mode", async () => {
    open();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
    expect(onUnlock).not.toHaveBeenCalled();
  });
});
