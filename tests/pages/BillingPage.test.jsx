// F-12 Goi credit (BE 2026-12-07): goi mua mot lan, credit khong het han; mua goi co phi lan dau -> tai khoan Gia dinh.
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mutationResult, queryResult, renderPage } from "../helpers/render";

const PLANS = [
  { id: "p0", code: "FREE", name: "Gói Miễn phí", kind: "free", priceVnd: 0, credits: 3 },
  { id: "p1", code: "CREDIT_20", name: "Gói 20 credit", kind: "pack", priceVnd: 49000, credits: 20 },
  { id: "p2", code: "CREDIT_60", name: "Gói 60 credit", kind: "pack", priceVnd: 119000, credits: 60 },
];
const FREE_SUB = { tier: "free", familyUnlockedAt: null, creditBalance: 3, limits: { maxChildren: 1, maxCharacters: 5, canSell: false }, usage: { childrenCount: 1, charactersCount: 2 } };
const FAMILY_SUB = { ...FREE_SUB, tier: "family", familyUnlockedAt: "2026-12-07T03:00:00.000Z", creditBalance: 23, limits: { maxChildren: 3, maxCharacters: 20, canSell: true } };

let sub;
let mutate;
vi.mock("../../src/hooks/useBilling", () => ({
  usePlans: () => queryResult(PLANS),
  useCheckoutPlan: () => mutationResult({ mutate }),
}));
vi.mock("../../src/hooks/useParent", async (importOriginal) => ({
  ...(await importOriginal()),
  useSubscription: () => queryResult(sub),
  useParentProfile: () => ({ creditBalance: null }),
}));
vi.mock("../../src/hooks/useStudio", () => ({ useAiPricing: () => queryResult(null) }));
vi.mock("../../src/components/parent/billing/PaymentHistory", () => ({ default: () => null }));
vi.mock("../../src/components/parent/billing/CreditHistory", () => ({ default: () => null }));
const { default: BillingPage } = await import("../../src/pages/parent/billing/BillingPage");

beforeEach(() => {
  sub = FREE_SUB;
  mutate = vi.fn();
});

describe("BillingPage (goi credit)", () => {
  it("chi hien goi credit co phi; goi Mien phi chi la dong qua dang ky", () => {
    renderPage(<BillingPage />);
    expect(screen.getByRole("heading", { name: "Gói 20 credit" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gói 60 credit" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Gói Miễn phí" })).not.toBeInTheDocument();
    expect(screen.getByText(/tặng 3 credit một lần khi đăng ký/)).toBeInTheDocument();
    expect(screen.getAllByText("/ mua một lần")).toHaveLength(2);
  });

  it("tai khoan Mien phi: hang, credit lay tu /subscriptions/me, gioi han, goi y mo Gia dinh", () => {
    renderPage(<BillingPage />);
    expect(screen.getByText("Tài khoản Miễn phí")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("1/1 bé · 2/5 nhân vật")).toBeInTheDocument();
    expect(screen.getByText("Chưa đăng bán truyện")).toBeInTheDocument();
    expect(screen.getAllByText(/Mở tài khoản Gia đình vĩnh viễn/)).toHaveLength(2);
  });

  it("tai khoan Gia dinh: hien ngay mo, duoc ban, khong goi y mo lai", () => {
    sub = FAMILY_SUB;
    renderPage(<BillingPage />);
    expect(screen.getByText("Tài khoản Gia đình")).toBeInTheDocument();
    expect(screen.getByText(/^Từ .+, không hết hạn$/)).toBeInTheDocument();
    expect(screen.getByText("Được đăng bán truyện")).toBeInTheDocument();
    expect(screen.queryByText(/Mở tài khoản Gia đình vĩnh viễn/)).not.toBeInTheDocument();
  });

  it("bam 'Mua gói' -> checkout dung goi", () => {
    renderPage(<BillingPage />);
    fireEvent.click(screen.getAllByRole("button", { name: "Mua gói" })[1]);
    expect(mutate).toHaveBeenCalledWith("p2", expect.any(Object));
  });
});
