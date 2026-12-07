// Kiem tra stack E2E len du: Web, API, 3 tai khoan demo dang nhap vao dung cong.
import { test, expect, loginUI, DEMO } from "../fixtures.js";

test.describe("smoke", () => {
  for (const [role, email, path] of [
    ["phu huynh", DEMO.parent, "/parent"],
    ["Specialist", DEMO.specialist, "/specialist"],
    ["Admin", DEMO.admin, "/admin"],
  ]) {
    test(`dang nhap ${role} -> vao ${path}`, async ({ page }) => {
      await loginUI(page, email);
      await expect(page).toHaveURL(new RegExp(`${path}(/|$)`));
    });
  }
});
