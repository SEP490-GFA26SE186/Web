// Quen mat khau: email chua dang ky / gui email loi -> bao loi, khong sang buoc nhap ma
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { renderPage } from "../helpers/render";
import api from "../../src/services/api";
import ForgotPasswordDialog from "../../src/components/auth/ForgotPasswordDialog";

const httpError = (status, message) => Object.assign(new Error("x"), { response: { status, data: { success: false, message } } });
const send = async (email = "la@test.vn") => {
  renderPage(<ForgotPasswordDialog onClose={() => {}} />);
  await userEvent.type(screen.getByPlaceholderText("Nhập email đã đăng ký"), email);
  await userEvent.click(screen.getByRole("button", { name: "Gửi mã khôi phục" }));
};

beforeEach(() => vi.restoreAllMocks());

it("email chua dang ky (404) -> bao loi kem link dang ky, o lai buoc nhap email; sua email thi mat loi", async () => {
  vi.spyOn(api, "post").mockRejectedValue(httpError(404, "Email này chưa được đăng ký tài khoản."));
  await send();
  expect(await screen.findByRole("alert")).toHaveTextContent("Email này chưa được đăng ký tài khoản.");
  expect(screen.getByRole("link", { name: "đăng ký ngay" })).toHaveAttribute("href", "/register");
  expect(screen.queryByPlaceholderText("Dán mã trong email")).toBeNull();
  await userEvent.type(screen.getByPlaceholderText("Nhập email đã đăng ký"), "x");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("link", { name: "đăng ký ngay" })).toBeNull();
});

it("gui email loi (502) -> bao thu lai, khong co link dang ky", async () => {
  vi.spyOn(api, "post").mockRejectedValue(httpError(502, "Bad gateway"));
  await send();
  expect(await screen.findByRole("alert")).toHaveTextContent("Chưa gửi được email, ba mẹ thử lại nhé");
  expect(screen.queryByRole("link", { name: "đăng ký ngay" })).toBeNull();
});

it("email da dang ky -> sang buoc nhap ma", async () => {
  vi.spyOn(api, "post").mockResolvedValue({ data: { success: true } });
  await send("me@test.vn");
  expect(await screen.findByPlaceholderText("Dán mã trong email")).toBeInTheDocument();
  expect(screen.getByText(/đã gửi tới me@test.vn/)).toBeInTheDocument();
});
