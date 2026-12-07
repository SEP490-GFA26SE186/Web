// F-06 Mau cau hoi: BE (2026-12-07) chan ban hanh khi khung cau hoi (o ①) qua limits.question_max_words = 15 tieng.
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mutationResult, renderPage } from "../../helpers/render";

const save = vi.fn();
const publish = vi.fn();
vi.mock("../../../src/hooks/usePedagogy", () => ({
  useCreateTemplate: () => mutationResult(),
  useUpdateTemplate: () => mutationResult(),
  useSaveTemplateDraft: () => mutationResult({ mutateAsync: save }),
  usePublishTemplate: () => mutationResult({ mutateAsync: publish }),
}));
vi.mock("../../../src/stores/toastStore", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const { default: TemplateVersionForm } = await import("../../../src/components/specialist/TemplateVersionForm");

const SHORT = "Lúc này {NV1} đang cảm thấy thế nào?"; // 8 tieng ({NV1} = 1, "?" dinh vao chu)
const LONG = "Khi bạn nhỏ trong truyện bị bạn giành mất đồ chơi yêu thích nhất, {NV1} sẽ cảm thấy thế nào?"; // 20 tieng

const template = (questionFrame) => ({
  id: "t1",
  title: "Cảm xúc nhân vật",
  answerFormat: "emotion_pick",
  subSkill: { id: "s1" },
  draft: { questionFrame, rationale: "Gọi tên cảm xúc", parentPrompts: ["Con thấy bạn ấy thế nào?"], allowedEmotions: [] },
});

const renderForm = (q) => renderPage(<TemplateVersionForm template={template(q)} onClose={vi.fn()} />);

beforeEach(() => {
  save.mockReset().mockResolvedValue({});
  publish.mockReset().mockResolvedValue({ latestPublished: { version: 2 } });
});

describe("TemplateVersionForm: gioi han 15 tieng o khung cau hoi", () => {
  it("dem tieng giong BE ({NVx} = 1 tieng, dau cau dung rieng khong tinh)", () => {
    renderForm(`${SHORT} ?`);
    expect(screen.getByText("8/15 tiếng")).toBeInTheDocument();
  });

  it("qua 15 tieng -> bao do va khong goi API ban hanh", async () => {
    renderForm(LONG);
    expect(screen.getByText(/^20\/15 tiếng/)).toHaveTextContent("rút gọn lại mới ban hành được");
    fireEvent.click(screen.getByRole("button", { name: "Ban hành" }));
    expect(await screen.findByText("Chưa đủ để ban hành, cần bổ sung:")).toBeInTheDocument();
    expect(screen.getByText("① Bé được hỏi về điều gì (20 tiếng, tối đa 15)")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it("BE tra 422 khung cau hoi qua dai -> hien nhan tieng Viet", async () => {
    publish.mockRejectedValue(new Error("Chưa đủ để ban hành, thiếu hoặc sai: questionFrame (16 tiếng, tối đa 15)."));
    renderForm(SHORT);
    fireEvent.click(screen.getByRole("button", { name: "Ban hành" }));
    expect(await screen.findByText("① Bé được hỏi về điều gì (16 tiếng, tối đa 15)")).toBeInTheDocument();
  });
});
