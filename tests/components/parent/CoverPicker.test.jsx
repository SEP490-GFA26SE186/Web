// F-04: chon tranh mot canh lam anh bia
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mutationResult, renderPage } from "../../helpers/render";

const mutate = vi.fn();
vi.mock("../../../src/hooks/useStudio", () => ({ useSetStoryCover: () => mutationResult({ mutate }) }));
const { default: CoverPicker } = await import("../../../src/components/parent/studio/CoverPicker");

const scene = (n, o = {}) => ({ id: `s${n}`, sceneOrder: n, imageStatus: "ready", imageUrl: `https://x/s${n}.png`, ...o });
const story = (o = {}) => ({ id: "st1", title: "Truyện", topic: { competency: "self_awareness" }, cover: { imageUrl: null, competency: "self_awareness" }, coverSceneId: null, scenes: [], ...o });

beforeEach(() => mutate.mockReset());

describe("CoverPicker", () => {
  it("chua co tranh -> bia mau theo nang luc, khong co nut chon", () => {
    renderPage(<CoverPicker story={story()} />);
    expect(screen.getByText(/Truyện chưa có tranh nên bìa dùng màu theo năng lực/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /làm bìa/ })).toBeNull();
  });

  it("dang ve va chua canh nao xong -> bao dang ve", () => {
    renderPage(<CoverPicker story={story({ scenes: [scene(1, { imageStatus: "generating", imageUrl: null })] })} />);
    expect(screen.getByText(/Tranh đang được vẽ/)).toBeInTheDocument();
  });

  it("chi liet ke canh da co tranh, theo thu tu canh; canh dang ve bi an", () => {
    renderPage(<CoverPicker story={story({ scenes: [scene(3), scene(1), scene(2, { imageStatus: "generating" })] })} />);
    const names = screen.getAllByRole("button", { name: /Dùng tranh cảnh \d làm bìa/ }).map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Dùng tranh cảnh 1 làm bìa", "Dùng tranh cảnh 3 làm bìa"]);
    expect(screen.getByText(/Còn cảnh đang vẽ/)).toBeInTheDocument();
  });

  it("bam canh 2 -> goi PUT cover voi sceneId cua canh 2", async () => {
    renderPage(<CoverPicker story={story({ scenes: [scene(1), scene(2)] })} />);
    await userEvent.click(screen.getByRole("button", { name: "Dùng tranh cảnh 2 làm bìa" }));
    expect(mutate).toHaveBeenCalledWith("s2", expect.any(Object));
  });

  it("canh dang lam bia duoc danh dau; bam lai khong goi API; 'Dung anh mac dinh' gui null", async () => {
    renderPage(<CoverPicker story={story({ coverSceneId: "s2", scenes: [scene(1), scene(2)] })} />);
    const s2 = screen.getByRole("button", { name: "Dùng tranh cảnh 2 làm bìa" });
    expect(s2).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(s2);
    expect(mutate).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Dùng ảnh mặc định/ }));
    expect(mutate).toHaveBeenCalledWith(null, expect.any(Object));
  });
});
