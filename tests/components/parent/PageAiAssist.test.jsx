// F-03: "Nho AI sua trang nay" — goi y, tu choi, het luot, mua them luot
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult, renderPage } from "../../helpers/render";

const hooks = vi.hoisted(() => ({ quota: null, rewrite: vi.fn(), buy: vi.fn() }));
vi.mock("../../../src/hooks/useStudio", () => ({
  useRewriteQuota: () => hooks.quota,
  useRewritePage: () => ({ mutate: hooks.rewrite, isPending: false }),
  useBuyRewritePack: () => ({ mutate: hooks.buy, isPending: false }),
}));
const { default: PageAiAssist } = await import("../../../src/components/parent/studio/PageAiAssist");

const onSuggest = vi.fn();
const quota = (remaining) => queryResult({ remaining, packSize: 5, packCost: 1 });
const open = () => renderPage(<PageAiAssist storyId="s1" pageId="p1" currentText="Chữ đang soạn" onSuggest={onSuggest} onClose={() => {}} />);
const ask = async (text) => {
  await userEvent.type(screen.getByRole("textbox"), text);
  await userEvent.click(screen.getByRole("button", { name: "Viết lại" }));
};

beforeEach(() => {
  hooks.quota = quota(5);
  hooks.rewrite.mockReset();
  hooks.buy.mockReset();
  onSuggest.mockReset();
});

describe("PageAiAssist", () => {
  it("gui yeu cau kem chu dang soan -> do goi y vao o soan, xoa yeu cau", async () => {
    hooks.rewrite.mockImplementation((body, { onSuccess }) => onSuccess({ status: "ok", text: "Chữ AI gợi ý" }));
    open();
    await ask("  viết ngắn lại ");
    expect(hooks.rewrite.mock.calls[0][0]).toEqual({ pageId: "p1", instruction: "viết ngắn lại", currentText: "Chữ đang soạn" });
    expect(onSuggest).toHaveBeenCalledWith("Chữ AI gợi ý");
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("AI tu choi -> hien ly do, khong doi chu", async () => {
    hooks.rewrite.mockImplementation((body, { onSuccess }) => onSuccess({ status: "refused", reason: "Lệch khỏi chuyện đang kể." }));
    open();
    await ask("đổi sang chuyện phi hành gia");
    expect(screen.getByText(/AI chưa sửa theo yêu cầu này: Lệch khỏi chuyện đang kể\./)).toBeInTheDocument();
    expect(onSuggest).not.toHaveBeenCalled();
  });

  it("chua go yeu cau (hoac chi khoang trang) -> khong bam duoc", async () => {
    open();
    expect(screen.getByRole("button", { name: "Viết lại" })).toBeDisabled();
    await userEvent.type(screen.getByRole("textbox"), "   ");
    expect(screen.getByRole("button", { name: "Viết lại" })).toBeDisabled();
  });

  it("bien: yeu cau bi cat o 300 ky tu", async () => {
    open();
    await userEvent.click(screen.getByRole("textbox"));
    await userEvent.paste("a".repeat(301));
    expect(screen.getByRole("textbox").value).toHaveLength(300);
    expect(screen.getByText(/300\/300 ký tự/)).toBeInTheDocument();
  });

  it("het luot -> an o nhap, mua them phai qua hop xac nhan", async () => {
    hooks.quota = quota(0);
    open();
    expect(screen.queryByRole("textbox")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Mua thêm 5 lượt · 1 credit/ }));
    expect(hooks.buy).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Mua lượt" }));
    expect(hooks.buy).toHaveBeenCalledTimes(1);
  });

  it("mua luot ma khong du credit (402) -> hien loi vao trang mua goi", async () => {
    hooks.quota = quota(0);
    hooks.buy.mockImplementation((_, { onError }) => onError(Object.assign(new Error("Không đủ credit"), { status: 402 })));
    open();
    await userEvent.click(screen.getByRole("button", { name: /Mua thêm 5 lượt/ }));
    await userEvent.click(screen.getByRole("button", { name: "Mua lượt" }));
    expect(screen.getByRole("link", { name: "Mua gói credit" })).toHaveAttribute("href", "/parent/billing");
  });
});
