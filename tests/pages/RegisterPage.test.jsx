// Dang ky phu huynh: kiem form (khop auth.validation.js cua BE) truoc khi goi API
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "../helpers/render";
import useAuthStore from "../../src/stores/authStore";

const register = vi.fn();
vi.mock("../../src/services/authService", async (orig) => ({ ...(await orig()), register: (b) => register(b) }));
const { default: RegisterPage } = await import("../../src/pages/auth/RegisterPage");

const VALID = { username: "me_bin", email: "me.bin@example.com", password: "matkhau8", confirm: "matkhau8" };
async function submit(over = {}) {
  const v = { ...VALID, ...over };
  renderPage(<RegisterPage />);
  if (v.username) await userEvent.type(screen.getByLabelText("Tên đăng nhập *"), v.username);
  if (v.email) await userEvent.type(screen.getByLabelText("Email *"), v.email);
  if (v.password) await userEvent.type(screen.getByLabelText("Mật khẩu *"), v.password);
  if (v.confirm) await userEvent.type(screen.getByLabelText("Nhập lại mật khẩu *"), v.confirm);
  await userEvent.click(screen.getByRole("button", { name: /Tạo tài khoản/ }));
}

beforeEach(() => {
  register.mockReset().mockRejectedValue(new Error("Email này đã được đăng ký"));
  useAuthStore.setState({ isAuthenticated: false, user: null });
});

describe("RegisterPage", () => {
  it.each([
    ["thieu ten dang nhap", { username: "" }, "Ba mẹ nhập tên đăng nhập nhé"],
    ["ten dang nhap co dau", { username: "mẹ bin" }, "Từ 3–50 ký tự, chỉ gồm chữ không dấu, số và dấu _"],
    ["email sai dang", { email: "me.bin" }, "Email chưa đúng định dạng"],
    ["mat khau 7 ky tu", { password: "matkhau", confirm: "matkhau" }, "Mật khẩu có ít nhất 8 ký tự"],
    ["nhap lai khong khop", { confirm: "matkhau9" }, "Mật khẩu nhập lại chưa khớp"],
  ])("%s -> bao loi, khong goi API", async (_, over, message) => {
    await submit(over);
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  it("hop le -> goi API; BE tu choi thi hien loi cua BE", async () => {
    await submit();
    await vi.waitFor(() => expect(register).toHaveBeenCalledWith(expect.objectContaining({ username: "me_bin", email: "me.bin@example.com", password: "matkhau8" })));
    expect(await screen.findByRole("alert")).toHaveTextContent("Email này đã được đăng ký");
  });
});
