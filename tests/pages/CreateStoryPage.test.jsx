// F-02: wizard tao truyen tung buoc (3 loi vao), dieu kien qua buoc, noi dung gui BE
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult, mutationResult, renderPage } from "../helpers/render";
import useAuthStore from "../../src/stores/authStore";

const api = vi.hoisted(() => ({ create: vi.fn(), analyze: vi.fn(), check: vi.fn(), generate: vi.fn() }));
const CHARS = [
  { id: "c1", name: "Bin", childId: "k1", appearance: "Tóc ngắn", portraitStatus: "none" },
  { id: "c2", name: "Mẹ", childId: null, appearance: "Tóc dài", portraitStatus: "none" },
  { id: "c3", name: "Bố", childId: null, appearance: "Đeo kính", portraitStatus: "none" },
];
vi.mock("../../src/hooks/useStudio", () => ({
  refreshCredit: () => {},
  useAiPricing: () =>
    queryResult({
      maxCharacters: 2,
      lengths: [
        { length: "short", pages: 8, credits: 1 },
        { length: "medium", pages: 12, credits: 2 },
        { length: "long", pages: 16, credits: 3 },
      ],
      images: { maxScenes: 4, scene: 1, characterPortrait: 1 },
    }),
  useCharacters: () => queryResult(CHARS),
  useCreateCharacter: () => mutationResult(),
  useCreateStory: () => mutationResult({ mutateAsync: api.create }),
  useAnalyzeStory: () => mutationResult({ mutateAsync: api.analyze }),
  useCheckStoryText: () => mutationResult({ mutateAsync: api.check }),
  useVoices: () => queryResult([]),
}));
vi.mock("../../src/hooks/useTopics", () => ({
  useTopics: () => queryResult([{ id: "t1", title: "Bạn mới ở lớp", ageMin: 5, ageMax: 8, skill: { caselCode: "relationship_skills" }, subSkills: [] }]),
}));
vi.mock("../../src/hooks/useChildProfile", () => {
  const kid = { id: "k1", name: "Bin", age: 6, preferredVoice: null };
  return { useSelectedChild: () => ({ child: kid, children: [kid] }) };
});
vi.mock("../../src/services/storyService", () => ({ generateStory: (id) => api.generate(id) }));
const { default: CreateStoryPage } = await import("../../src/pages/parent/studio/CreateStoryPage");

const click = (name, role = "button") => userEvent.click(screen.getByRole(role, { name }));
const next = (label) => click(`Tiếp: ${label}`);
const open = (entry) => {
  renderPage(<CreateStoryPage />, { route: "/parent/studio/new", path: "/parent/studio/new" });
  return click(entry);
};
const STORY = "Chiều nay bạn Tùng giành xe, Mẹ phải can hai bạn.";

beforeEach(() => {
  window.scrollTo = () => {};
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} }); // jsdom khong co (SegmentedControl dung)
  api.create.mockReset().mockResolvedValue({ id: "s1" });
  api.generate.mockReset().mockResolvedValue({});
  api.check.mockReset().mockResolvedValue({});
  api.analyze.mockReset().mockResolvedValue({
    analysisToken: "tok",
    momentSummary: "Bin bị giành đồ chơi",
    seedEvent: null,
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    subSkills: [{ id: "sk1", nameVi: "Gọi tên cảm xúc", position: 1, source: "moment", skill: { caselCode: "self_awareness" } }],
  });
  useAuthStore.setState({ user: { wallet: { creditBalance: 20 } } });
});

describe("CreateStoryPage", () => {
  it("chuyen mau: chua chon chuyen thi khong qua buoc", async () => {
    await open("Chuyện mẫu");
    await next("Nhân vật");
    expect(screen.getByText("Ba mẹ chọn một chuyện mẫu nhé")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Nhân vật trong truyện" })).toBeNull();
  });

  it("chuyen mau: di het wizard -> gui dung noi dung (nhan vat cua be duoc chon san lam chinh) roi cho AI viet", async () => {
    await open("Chuyện mẫu");
    await click(/Bạn mới ở lớp/, "radio");
    await next("Nhân vật");
    expect(screen.getByRole("checkbox", { name: "Chọn Bin" })).toBeChecked();
    await next("Độ dài");
    await click(/^Ngắn/, "radio");
    await next("Tên & giọng đọc");
    await next("Xem lại & tạo");
    expect(screen.getByText("Ba mẹ đặt tên cho truyện nhé")).toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện"), "Bin và bạn mới");
    await next("Xem lại & tạo");
    await click("Tạo & cho AI viết");
    await vi.waitFor(() => expect(api.generate).toHaveBeenCalledWith("s1"));
    expect(api.create).toHaveBeenCalledWith({
      entry: "topic",
      topicId: "t1",
      length: "short",
      title: "Bin và bạn mới",
      characters: [{ characterId: "c1", isMain: true }],
      useTts: true,
      useAiImage: false,
    });
  });

  it("gioi han nhan vat: du 2/2 thi nhan vat thu ba bi khoa", async () => {
    await open("Chuyện mẫu");
    await click(/Bạn mới ở lớp/, "radio");
    await next("Nhân vật");
    await click("Chọn Mẹ", "checkbox");
    expect(screen.getByText("Đã chọn 2/2")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Chọn Bố" })).toBeDisabled();
  });

  it("ke chuyen nha minh: loi ke 19 ky tu bi chan; nhac ten nhan vat chua chon thi goi y them", async () => {
    await open("Kể chuyện nhà mình");
    const box = screen.getByPlaceholderText(/Kể lại chuyện đã xảy ra/);
    await userEvent.type(box, "a".repeat(19));
    await next("Nhân vật");
    expect(screen.getByText(/ít nhất 20 ký tự/)).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, STORY);
    await click("Thêm vào truyện");
    await next("Nhân vật");
    expect(screen.getByRole("checkbox", { name: "Chọn Mẹ" })).toBeChecked();
  });

  it("ke chuyen nha minh: phan tich truoc, 'Chi ke truyen' gui scored = false kem analysisToken", async () => {
    await open("Kể chuyện nhà mình");
    await userEvent.type(screen.getByPlaceholderText(/Kể lại chuyện đã xảy ra/), STORY);
    await next("Nhân vật");
    await next("Độ dài");
    await next("Tên & giọng đọc");
    await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện"), "Xe đồ chơi");
    await click("Xem bé sẽ tập gì");
    expect(await screen.findByText("Gọi tên cảm xúc")).toBeInTheDocument();
    expect(api.create).not.toHaveBeenCalled();
    await click("Chỉ kể truyện, không chấm điểm");
    await vi.waitFor(() => expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ entry: "family", scored: false, analysisToken: "tok", situation: STORY })));
  });

  it("loi ke / ten truyen co tu khoa chan -> bao tu bi chan, khong sang buoc sau; sua lai thi qua", async () => {
    const blocked = (kw) =>
      Object.assign(new Error("Có từ không phù hợp"), { status: 422, errors: [{ message: `Có từ không phù hợp cho bé: “${kw}”. Hãy diễn đạt khác.` }] });
    await open("Kể chuyện nhà mình");
    const box = screen.getByPlaceholderText(/Kể lại chuyện đã xảy ra/);
    // Dan thay vi go tung chu: loi ke dai, go tung phim de qua 5s khi may ban
    await userEvent.click(box);
    await userEvent.paste(`${STORY} ma túy`);
    api.check.mockRejectedValueOnce(blocked("ma túy"));
    await next("Nhân vật");
    expect(await screen.findByRole("alert")).toHaveTextContent("“ma túy”");
    expect(box.closest("section")).toContainElement(screen.getByRole("alert")); // trong card "Kể chuyện của bé"
    expect(api.check).toHaveBeenLastCalledWith({ situation: `${STORY} ma túy` });
    expect(screen.queryByRole("group", { name: "Nhân vật trong truyện" })).toBeNull();

    await userEvent.clear(box);
    await userEvent.paste(STORY);
    await next("Nhân vật");
    expect(await screen.findByRole("group", { name: "Nhân vật trong truyện" })).toBeInTheDocument();
    await next("Độ dài");
    await next("Tên & giọng đọc");
    await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện"), "Dao găm");
    api.check.mockRejectedValueOnce(blocked("dao găm"));
    await click("Xem bé sẽ tập gì");
    expect(await screen.findByRole("alert")).toHaveTextContent("“dao găm”");
    expect(api.check).toHaveBeenLastCalledWith({ title: "Dao găm" });
    expect(api.analyze).not.toHaveBeenCalled();
  });

  it("phan tich loi (502) -> bao loi, o lai buoc truoc", async () => {
    api.analyze.mockRejectedValue(Object.assign(new Error("Bad gateway"), { status: 502 }));
    await open("Kể chuyện nhà mình");
    await userEvent.type(screen.getByPlaceholderText(/Kể lại chuyện đã xảy ra/), STORY);
    await next("Nhân vật");
    await next("Độ dài");
    await next("Tên & giọng đọc");
    await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện"), "Xe đồ chơi");
    await click("Xem bé sẽ tập gì");
    expect(await screen.findByText("Chưa phân tích được, ba mẹ thử lại nhé")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Nhập tên truyện")).toHaveValue("Xe đồ chơi");
  });

  it("khong du credit -> khoa nut tao, dan toi trang mua goi", async () => {
    useAuthStore.setState({ user: { wallet: { creditBalance: 1 } } });
    await open("Chuyện mẫu");
    await click(/Bạn mới ở lớp/, "radio");
    await next("Nhân vật");
    await next("Độ dài");
    await next("Tên & giọng đọc");
    await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện"), "Truyện");
    await next("Xem lại & tạo");
    expect(screen.getByRole("button", { name: "Tạo & cho AI viết" })).toBeDisabled();
    expect(screen.getByText(/cần 2 credit, ba mẹ còn 1 credit/)).toBeInTheDocument();
  });

  it("tu viet: khong can chuyen mau, khong co buoc Do dai, khong goi AI", async () => {
    await open("Tự viết");
    await next("Nhân vật");
    await next("Tên & giọng đọc");
    await userEvent.type(screen.getByPlaceholderText("Nhập tên truyện"), "Truyện của mẹ");
    await next("Xem lại & tạo");
    await click("Tạo truyện");
    await vi.waitFor(() => expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ length: "custom", useAiImage: false })));
    expect(api.create.mock.calls[0][0]).not.toHaveProperty("topicId");
    expect(api.generate).not.toHaveBeenCalled();
  });
});
