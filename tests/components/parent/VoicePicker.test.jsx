// Chon giong doc cho truyen: 6 giong (3 mien x nu / nam) + lua chon mac dinh
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult, renderPage } from "../../helpers/render";

vi.mock("../../../src/hooks/useStudio", () => ({ useVoices: () => queryResult([]) }));
const { default: VoicePicker } = await import("../../../src/components/parent/studio/VoicePicker");
const onChange = vi.fn();
beforeEach(() => {
  onChange.mockReset();
});

describe("VoicePicker", () => {
  it("BE chua tra danh sach -> van hien du 6 giong", () => {
    renderPage(<VoicePicker value={null} onChange={onChange} />);
    expect(screen.getAllByRole("radio")).toHaveLength(6);
  });

  it("value = null -> lua chon mac dinh dang bat; chon giong khac -> tra ma giong", async () => {
    renderPage(<VoicePicker value={null} onChange={onChange} defaultOption="Giọng mặc định" />);
    expect(screen.getByRole("button", { name: /Giọng mặc định/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getAllByRole("radio")[0]);
    expect(onChange).toHaveBeenCalledWith(expect.stringMatching(/^(northern|central|southern)_(female|male)$/));
  });

  it("dang chon mot giong -> bam mac dinh tra ve null; khoa thi khong chon duoc", async () => {
    const { unmount } = renderPage(<VoicePicker value="southern_female" onChange={onChange} defaultOption="Giọng mặc định" />);
    expect(screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: /Giọng mặc định/ }));
    expect(onChange).toHaveBeenCalledWith(null);
    unmount();
    renderPage(<VoicePicker value={null} onChange={onChange} disabled />);
    for (const r of screen.getAllByRole("radio")) expect(r).toBeDisabled();
  });
});
