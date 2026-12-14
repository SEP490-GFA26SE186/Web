// F-16: diem dung tren man doc cua be (BE cham, may be khong co dap an)
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult, renderPage } from "../../helpers/render";

const send = vi.fn();
vi.mock("../../../src/hooks/useKid", () => ({
  useAnswer: () => ({ mutate: send, isPending: false, isError: false }),
  useUiAudio: () => queryResult({}),
}));
vi.mock("../../../src/utils/kidAudio", () => ({ playSequence: async () => {}, stopAudio: () => {} }));
const { default: KidCheckpoint } = await import("../../../src/components/kid/KidCheckpoint");

const reply = (...results) => results.forEach((r) => send.mockImplementationOnce((_, { onSuccess }) => onSuccess(r)));
const onDone = vi.fn();
const show = (checkpoint, result = null) =>
  renderPage(<KidCheckpoint sessionId="ss" checkpoint={{ id: "c1", question: "Bin thấy thế nào?", ...checkpoint }} result={result} onDone={onDone} />);

beforeEach(() => {
  send.mockReset();
  onDone.mockReset();
});

describe("KidCheckpoint", () => {
  it("cam xuc: sai lan dau -> goi y, chon lai dung -> khen va xong", async () => {
    reply({ done: false, correct: false, hint: "Nhìn nét mặt bạn nhé" }, { done: true, correct: true });
    show({ type: "emotion_self" });
    await userEvent.click(screen.getByRole("button", { name: "Vui" }));
    expect(screen.getByText("Nhìn nét mặt bạn nhé")).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Buồn" }));
    expect(send.mock.calls[1][0]).toMatchObject({ checkpointId: "c1", emotion: "sad" });
    expect(screen.getByText("Đúng rồi! Con giỏi quá!")).toBeInTheDocument();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Vui" })).toBeDisabled();
  });

  it("goc nhin: sai ca hai lan -> bao dap an, khoa lua chon", async () => {
    reply({ done: false, correct: false }, { done: true, correct: false, answer: { optionId: "o2" } });
    show({ type: "perspective", options: [{ id: "o1", text: "Bạn giận" }, { id: "o2", text: "Bạn buồn" }] });
    await userEvent.click(screen.getByRole("button", { name: "Bạn giận" }));
    expect(screen.getByText("Con thử chọn lại nhé!")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Bạn giận" }));
    expect(screen.getByText(/Đáp án là ô đang sáng/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bạn buồn" })).toHaveClass("border-secondary");
  });

  it("giai quyet van de: chon mot lan -> hien phan hoi cua phuong an", async () => {
    reply({ done: true, feedback: "Nói với bạn là cách hay đó." });
    show({ type: "problem_solving", options: [{ id: "o1", text: "Nói với bạn" }, { id: "o2", text: "Bỏ đi" }] });
    await userEvent.click(screen.getByRole("button", { name: "Nói với bạn" }));
    expect(send).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Nói với bạn là cách hay đó.")).toBeInTheDocument();
  });

  it("suy ngam: khong co lua chon, bam 'Con ke xong roi' la xong", async () => {
    reply({ done: true });
    show({ type: "reflection" });
    await userEvent.click(screen.getByRole("button", { name: "Con kể xong rồi" }));
    expect(screen.getByText("Cảm ơn con đã kể!")).toBeInTheDocument();
  });

  it("doc tiep luot do (da tra loi) -> khong cho chon lai", () => {
    show({ type: "emotion_other" }, { done: true, correct: true });
    for (const name of ["Vui", "Buồn", "Giận", "Sợ", "Bình thường"]) expect(screen.getByRole("button", { name })).toBeDisabled();
  });
});
