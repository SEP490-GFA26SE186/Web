import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, BookMarked, Check, House, Image as ImageIcon, Loader2, PenLine, Plus, Sparkles } from "lucide-react";
import Modal from "../../../components/common/Modal";
import Switch from "../../../components/common/Switch";
import CaselTag from "../../../components/parent/library/CaselTag";
import { fieldClass } from "../../../components/parent/studio/PageEditor";
import SubSkillPicker from "../../../components/parent/studio/SubSkillPicker";
import TopicPicker from "../../../components/parent/studio/TopicPicker";
import VoicePicker from "../../../components/parent/studio/VoicePicker";
import { AI_LENGTHS } from "../../../constants/story";
import { voiceLabel } from "../../../constants/voices";
import { sortStoryCharacters } from "../../../utils/characterOrder";
import { findMentionedCharacters } from "../../../utils/mentionedCharacters";
import { ROUTES } from "../../../constants/routes";
import { refreshCredit, useAiPricing, useCreateCharacter, useCharacters, useCreateStory, useAnalyzeStory, useCheckStoryText } from "../../../hooks/useStudio";
import { useTopics } from "../../../hooks/useTopics";
import { useSelectedChild } from "../../../hooks/useChildProfile";
import { generateStory } from "../../../services/storyService";
import useAuthStore from "../../../stores/authStore";
import { toast } from "../../../stores/toastStore";
import { Badge, Button, ChoiceCard, SegmentedControl } from "../../../components/ui";

function Section({ step, title, hint, children }) {
  return (
    <section className="card space-y-4 p-5 md:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-white">{step}</span>
        <div>
          <h2 className="text-lg leading-7">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-navy/60">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function NewCharacterModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ name: "", appearance: "" });
  const create = useCreateCharacter();
  const submit = (e) => {
    e.preventDefault();
    create.mutate(
      { name: form.name.trim(), appearance: form.appearance.trim() },
      {
        onSuccess: (character) => {
          setForm({ name: "", appearance: "" });
          onCreated(character);
        },
      },
    );
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm nhân vật gia đình"
      description="Ông bà, anh chị em, bạn bè… Tên thật không gửi cho AI, chỉ mô tả ngoại hình."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form="character-form" loading={create.isPending} disabled={!form.name.trim() || !form.appearance.trim()}>
            Thêm nhân vật
          </Button>
        </>
      }
    >
      <form id="character-form" onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Tên gọi</span>
          <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={fieldClass} placeholder="Nhập tên nhân vật" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Ngoại hình</span>
          <textarea
            value={form.appearance}
            onChange={(e) => setForm((f) => ({ ...f, appearance: e.target.value }))}
            rows={3}
            className={fieldClass}
            placeholder="Mô tả ngoại hình của nhân vật: tóc, dáng người, trang phục…"
          />
        </label>
        {create.error && <p className="text-sm font-semibold text-danger">{create.error.message}</p>}
      </form>
    </Modal>
  );
}

const SITUATION_MIN = 20;
const SITUATION_MAX = 2000;

// Ba lối vào (spec 2026-10-22 §3): "Kể chuyện nhà mình" đặt đầu tiên
const ENTRIES = [
  {
    value: "family",
    icon: House,
    title: "Kể chuyện nhà mình",
    text: "Ba mẹ kể chuyện bé vừa gặp, AI tìm khoảnh khắc khó và viết truyện để bé tập lại đúng lúc đó.",
    note: "Có báo cáo EQ (tắt được)",
  },
  {
    value: "topic",
    icon: BookMarked,
    title: "Chuyện mẫu",
    text: "Chọn chuyện chuyên gia soạn sẵn, mỗi chuyện giúp bé tập một năng lực cảm xúc (CASEL).",
    note: "Có báo cáo EQ",
  },
  {
    value: "manual",
    icon: PenLine,
    title: "Tự viết",
    text: "Ba mẹ tự viết từng trang và điểm dừng (4–20 trang).",
    note: "Không tính vào báo cáo EQ",
  },
];

// Kỹ năng đến từ đâu (story_sub_skills.source)
const SKILL_SOURCE = {
  moment: "từ khoảnh khắc trong chuyện",
  need: "bé đang cần tập",
  parent: "ba mẹ chọn",
};

/** Lỗi phân tích / tạo truyện "Kể chuyện nhà mình" → lời tiếng Việt (502: AI lỗi; 429: quá lượt trong ngày). */
/** Lỗi có tính vi phạm AI: từ bị chặn + câu "lần thứ X/Y" (hoặc đã tạm khoá) của BE. */
const violationText = (err) =>
  err.aiViolation && err.serverMessage
    ? [...new Set([...(err.errors ?? []).map((e) => e.message), err.serverMessage])].join("\n")
    : null;

const familyError = (err) => {
  if (err.status === 502 || err.status >= 500) return "Chưa phân tích được, ba mẹ thử lại nhé";
  const violation = violationText(err);
  if (violation) return violation;
  if (err.status === 429) return err.message || "Hôm nay ba mẹ đã phân tích nhiều lần rồi, mai thử lại nhé";
  return err.errors?.[0]?.message || err.message;
};

/** Chân dung nhỏ trên thẻ chọn nhân vật; chưa có ảnh → chữ cái đầu. */
function CharacterThumb({ character }) {
  if (character.portraitImageUrl) {
    return <img src={character.portraitImageUrl} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full border border-navy/10 object-cover" />;
  }
  return (
    <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary-tint text-sm font-bold text-secondary-dark">
      {character.name?.trim()?.[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

function CreateStoryPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const creditBalance = useAuthStore((s) => s.user?.wallet?.creditBalance);
  const topics = useTopics({});
  const { child, children } = useSelectedChild();
  const characters = useCharacters();
  const createStory = useCreateStory();
  const analyze = useAnalyzeStory();
  const checkText = useCheckStoryText();
  const pricing = useAiPricing();
  const priceOf = (len) => pricing.data?.lengths?.find((p) => p.length === len);

  // ?topicId= từ "Chuyện mẫu nên đọc tiếp" của Báo cáo EQ → mở thẳng lối vào Chuyện mẫu, chọn sẵn chuyện
  const [searchParams] = useSearchParams();
  const suggestedTopicId = searchParams.get("topicId");
  const [entry, setEntry] = useState(suggestedTopicId ? "topic" : null);
  const [topicId, setTopicId] = useState(suggestedTopicId);
  const [selected, setSelected] = useState([]); // characterId theo thứ tự chọn
  const [mainId, setMainId] = useState(null);
  const [length, setLength] = useState("medium");
  const [title, setTitle] = useState("");
  const [situation, setSituation] = useState("");
  const [useTts, setUseTts] = useState(true);
  const [voice, setVoice] = useState(null); // null = để BE chọn: giọng gợi ý của bé là nhân vật chính, rồi giọng mặc định
  const [useAiImage, setUseAiImage] = useState(false);
  const [analysis, setAnalysis] = useState(null); // kết quả POST /stories/analyze (màn xác nhận)
  const [picking, setPicking] = useState(false);
  const [showNewCharacter, setShowNewCharacter] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isAi = entry === "family" || entry === "topic";

  // Chọn sẵn nhân vật đại diện của bé đang chọn trên header làm nhân vật chính, tới khi ba mẹ tự chọn / bỏ chọn
  const [touched, setTouched] = useState(false);
  const [prefilled, setPrefilled] = useState(null);
  const kidCharacterId = (characters.data ?? []).find((c) => c.childId && c.childId === child?.id)?.id ?? null;
  if (!touched && kidCharacterId && prefilled !== kidCharacterId) {
    setPrefilled(kidCharacterId);
    setSelected([kidCharacterId]);
    setMainId(kidCharacterId);
  }

  // Số nhân vật tối đa trong một truyện (BE: limits.story_max_characters)
  const maxCharacters = pricing.data?.maxCharacters ?? 5;
  const atMax = selected.length >= maxCharacters;
  // Nhân vật đã lưu được nhắc tên trong lời kể nhưng chưa chọn → gợi ý thêm (ba mẹ bỏ qua được)
  const [dismissedMentions, setDismissedMentions] = useState([]);
  const mentioned =
    entry === "family"
      ? findMentionedCharacters(situation, characters.data ?? []).filter((c) => !selected.includes(c.id) && !dismissedMentions.includes(c.id))
      : [];

  const toggleCharacter = (id) => {
    setTouched(true);
    if (!selected.includes(id) && selected.length >= maxCharacters) {
      toast.error(`Mỗi truyện có tối đa ${maxCharacters} nhân vật`);
      return;
    }
    const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    setSelected(next);
    // Nhân vật chính bị bỏ chọn (hoặc chưa có) → lấy nhân vật đầu tiên còn lại
    if (!next.includes(mainId)) setMainId(next[0] ?? null);
  };

  // Giá của lần AI viết này (theo độ dài đang chọn) và credit còn lại sau khi viết
  const cost = isAi ? priceOf(length)?.credits : 0;
  const afterCost = creditBalance != null && cost != null ? creditBalance - cost : null;
  const notEnough = isAi && afterCost != null && afterCost < 0;

  // Tranh AI (chỉ truyện AI viết): tối đa `maxScenes` cảnh + chân dung còn thiếu của nhân vật đã chọn.
  // Trừ dần khi vẽ (sau khi AI viết xong chữ); thiếu credit thì truyện vẫn viết, chỉ vẽ được đến đâu hay đến đó.
  const imageCosts = pricing.data?.images;
  const missingPortraits = (characters.data ?? []).filter(
    (c) => selected.includes(c.id) && !c.portraitImageUrl && c.portraitStatus === "none",
  ).length;
  const imagesMax = isAi && useAiImage && imageCosts ? imageCosts.maxScenes * imageCosts.scene + missingPortraits * imageCosts.characterPortrait : 0;
  // Với credit còn lại sau khi viết chữ: BE vẽ chân dung còn thiếu trước, rồi mới tới từng cảnh.
  const imagePlan = (() => {
    if (!imagesMax || afterCost == null || notEnough) return null;
    const portraitCost = missingPortraits * imageCosts.characterPortrait;
    const scenes = afterCost < portraitCost ? 0 : Math.min(imageCosts.maxScenes, Math.floor((afterCost - portraitCost) / imageCosts.scene));
    return { scenes, full: afterCost >= imagesMax, none: scenes === 0 };
  })();

  // topicId lấy từ URL có thể là chuyện mẫu đã tắt → chỉ coi là đã chọn khi có trong danh sách
  const chosenTopicId = (topics.data ?? []).some((t) => t.id === topicId) ? topicId : null;
  const situationLength = situation.trim().length;
  const missing =
    (entry === "topic" && !chosenTopicId && "Ba mẹ chọn một chuyện mẫu nhé") ||
    (entry === "family" && situationLength < SITUATION_MIN && `Ba mẹ kể chuyện dài thêm một chút nhé (ít nhất ${SITUATION_MIN} ký tự)`) ||
    (entry === "family" && situationLength > SITUATION_MAX && `Lời kể tối đa ${SITUATION_MAX} ký tự`) ||
    (selected.length === 0 && "Ba mẹ chọn ít nhất một nhân vật nhé") ||
    (!title.trim() && "Ba mẹ đặt tên cho truyện nhé") ||
    (notEnough && `Truyện này cần ${cost} credit, ba mẹ còn ${creditBalance} credit`) ||
    "";

  // Nhân vật chính đứng đầu → token {NV1}; thứ tự còn lại theo lúc chọn. Analyze và tạo truyện phải gửi giống nhau.
  const orderedCharacters = () =>
    [mainId, ...selected.filter((id) => id !== mainId)].map((characterId) => ({ characterId, isMain: characterId === mainId }));
  const mainName = (characters.data ?? []).find((c) => c.id === mainId)?.name ?? "bé";
  // Thẻ chọn nhân vật: bé đang chọn → các bé khác → nhân vật khác (tạo sớm trước)
  const characterChoices = sortStoryCharacters(characters.data ?? [], { children, selectedChildId: child?.id });
  // Giọng gợi ý của bé là nhân vật chính (hồ sơ bé) — BE dùng khi ba mẹ không chọn giọng riêng cho truyện.
  const mainChild = children.find((c) => c.id === (characters.data ?? []).find((x) => x.id === mainId)?.childId);
  const suggestedVoice = mainChild?.preferredVoice;

  const pickEntry = (value) => {
    setEntry(value);
    setStepIndex(0);
    setAnalysis(null);
    setError("");
    if (value === "manual") setUseAiImage(false);
  };

  // ---- Wizard: mỗi lần một bước, khung tóm tắt bên cạnh ----
  const [stepIndex, setStepIndex] = useState(0);
  const steps = !entry
    ? []
    : [
        entry === "family" ? { key: "story", label: "Kể chuyện" } : { key: "topic", label: "Chọn chuyện" },
        { key: "characters", label: "Nhân vật" },
        ...(isAi ? [{ key: "length", label: "Độ dài" }] : []),
        { key: "settings", label: "Tên & giọng đọc" },
        { key: "review", label: entry === "family" ? "Bé sẽ tập gì" : "Xem lại & tạo" },
      ];
  const step = steps[stepIndex]?.key;
  const isLastBeforeReview = steps[stepIndex + 1]?.key === "review";

  /** Lỗi chặn rời một bước (rỗng = qua được). Cùng điều kiện với `missing`, chia theo bước. */
  const stepError = (key) => {
    if (key === "topic") return entry === "topic" && !chosenTopicId ? "Ba mẹ chọn một chuyện mẫu nhé" : "";
    if (key === "story") {
      if (situationLength < SITUATION_MIN) return `Ba mẹ kể chuyện dài thêm một chút nhé (ít nhất ${SITUATION_MIN} ký tự)`;
      if (situationLength > SITUATION_MAX) return `Lời kể tối đa ${SITUATION_MAX} ký tự`;
      return "";
    }
    if (key === "characters") return selected.length === 0 ? "Ba mẹ chọn ít nhất một nhân vật nhé" : "";
    if (key === "settings") return !title.trim() ? "Ba mẹ đặt tên cho truyện nhé" : "";
    return "";
  };

  const showStep = (i) => {
    setStepIndex(i);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Quay lại bước trước: kết quả phân tích gắn với lời kể + nhân vật + độ dài → bỏ để phân tích lại
  const goBack = (i) => {
    if (i >= stepIndex) return;
    setAnalysis(null);
    showStep(i);
  };

  /** Bước có chữ ba mẹ nhập: hỏi BE từ khoá Specialist chặn; có (hoặc chưa kiểm được) thì ở lại bước này. */
  const passKeywordCheck = async (key) => {
    const payload = key === "story" ? { situation: situation.trim() } : key === "settings" ? { title: title.trim() } : null;
    if (!payload) return true;
    setError("");
    try {
      await checkText.mutateAsync(payload);
      return true;
    } catch (err) {
      setError(violationText(err) || err.errors?.map((e) => e.message).join("\n") || err.message);
      return false;
    }
  };

  const goNext = async () => {
    const err = stepError(step);
    if (err) return setError(err);
    if (!(await passKeywordCheck(step))) return;
    if (isLastBeforeReview && entry === "family") {
      if (await runAnalyze()) showStep(stepIndex + 1);
      return;
    }
    showStep(stepIndex + 1);
  };

  /** Phân tích lời kể; true khi có kết quả (wizard mới sang bước "Bé sẽ tập gì"). */
  const runAnalyze = async (subSkillIds) => {
    if (missing) {
      setError(missing);
      return false;
    }
    setError("");
    try {
      const result = await analyze.mutateAsync({
        situation: situation.trim(),
        characters: orderedCharacters(),
        length,
        ...(subSkillIds?.length && { subSkillIds }),
      });
      setAnalysis(result);
      return true;
    } catch (err) {
      setError(familyError(err));
      return false;
    } finally {
      setPicking(false);
    }
  };

  /** Tạo truyện rồi (truyện AI) cho AI viết ngay; xong mở trình sửa truyện. */
  const createAndOpen = async (payload, ai) => {
    setError("");
    setSubmitting(true);
    try {
      const story = await createStory.mutateAsync(payload);
      if (ai) {
        try {
          await generateStory(story.id);
          refreshCredit(queryClient); // credit vừa bị giữ
          if (cost > 0) toast.success(`Đã dùng ${cost} credit — AI đang viết truyện`);
        } catch (err) {
          // Truyện đã tạo; báo lỗi rồi để trang editor cho bấm "Cho AI viết" lại
          toast.error(err.status === 402 ? "Ba mẹ không đủ credit để AI viết truyện" : err.message);
        }
      }
      navigate(ROUTES.PARENT.studioStory(story.id));
    } catch (err) {
      setError(entry === "family" ? familyError(err) : err.errors?.[0]?.message || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const base = () => ({ title: title.trim(), characters: orderedCharacters(), useTts, ...(useTts && voice && { voice }) });

  const submit = () => {
    if (missing) return setError(missing);
    if (entry === "topic") return createAndOpen({ entry: "topic", topicId: chosenTopicId, length, ...base(), useAiImage }, true);
    // Tự viết có thể không gắn chuyện mẫu; BE đặt entry = handwritten
    return createAndOpen({ ...(chosenTopicId && { topicId: chosenTopicId }), length: "custom", ...base(), useAiImage: false }, false);
  };

  const createFamily = (scored) => {
    if (notEnough) return setError(`Truyện này cần ${cost} credit, ba mẹ còn ${creditBalance} credit`);
    if (analysis.expiresAt && new Date(analysis.expiresAt) <= new Date()) {
      setAnalysis(null);
      return setError("Bản phân tích đã hết hạn, ba mẹ bấm “Xem bé sẽ tập gì” lại nhé");
    }
    createAndOpen(
      {
        entry: "family",
        length,
        ...base(),
        situation: situation.trim(),
        analysisToken: analysis.analysisToken,
        scored,
        useAiImage,
      },
      true,
    );
  };

  const entryMeta = ENTRIES.find((e) => e.value === entry);
  const EntryIcon = entryMeta?.icon;
  const busy = submitting || analyze.isPending || checkText.isPending;
  const sortedSkills = [...(analysis?.subSkills ?? [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

  const costNote =
    cost == null ? (
      "Đang tải giá…"
    ) : notEnough ? (
      <p className="font-semibold text-danger">
        Truyện {priceOf(length) ? `${priceOf(length).pages} trang` : "này"} cần {cost} credit, ba mẹ còn {creditBalance} credit. Chọn độ dài ngắn hơn hoặc{" "}
        <Link to={ROUTES.PARENT.BILLING} className="underline">nâng gói</Link>.
      </p>
    ) : cost === 0 ? (
      "Lần viết này miễn phí."
    ) : (
      <p>
        AI viết truyện này dùng <span className="font-bold text-navy">{cost} credit</span>
        {afterCost != null && (
          <>
            {" "}— ba mẹ đang có {creditBalance}, còn <span className="font-bold text-navy">{afterCost}</span> sau khi viết
          </>
        )}
        . Nếu AI viết lỗi, credit được hoàn lại.
        {imagesMax > 0 && (
          <span className={`mt-1 block ${imagePlan && !imagePlan.full ? "font-semibold text-amber-700" : ""}`}>
            Tranh dùng thêm <span className="font-bold">tối đa {imagesMax} credit</span>
            {imagePlan?.none
              ? " — sau khi viết chữ không còn đủ credit, truyện sẽ không có tranh."
              : imagePlan && !imagePlan.full
                ? ` — chỉ đủ vẽ ${imagePlan.scenes}/${imageCosts.maxScenes} cảnh.`
                : ", trừ dần khi vẽ từng cảnh."}
          </span>
        )}
      </p>
    );

  // Khung cảnh báo ngay dưới công tắc tranh: phụ huynh thấy trước sẽ được bao nhiêu tranh với credit hiện có.
  const imageNotice =
    isAi && useAiImage && imagePlan ? (
      <div
        role={imagePlan.full ? "status" : "alert"}
        className={`flex gap-3 rounded-2xl border px-4 py-3 text-sm ${
          imagePlan.full ? "border-secondary/30 bg-secondary-tint text-secondary-dark" : "border-amber-300 bg-amber-100 text-amber-900"
        }`}
      >
        {imagePlan.full ? <ImageIcon size={18} className="mt-0.5 shrink-0" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0" />}
        <div className="space-y-1">
          <p className="font-bold">
            {imagePlan.full
              ? `Đủ credit vẽ cả ${imageCosts.maxScenes} cảnh`
              : imagePlan.none
                ? "Truyện sẽ không có tranh"
                : `Chỉ đủ credit vẽ ${imagePlan.scenes}/${imageCosts.maxScenes} cảnh`}
          </p>
          <p>
            Tranh tốn thêm tối đa <b>{imagesMax} credit</b> ({imageCosts.maxScenes} cảnh × {imageCosts.scene}
            {missingPortraits ? ` + ${missingPortraits} chân dung × ${imageCosts.characterPortrait}` : ""}). Sau khi AI viết chữ, ba mẹ còn{" "}
            <b>{afterCost} credit</b>.
          </p>
          {!imagePlan.full && (
            <p>
              Truyện vẫn được viết đầy đủ{imagePlan.none ? ", chỉ là không có tranh" : ", các cảnh còn lại không có tranh"}. Ba mẹ có thể chọn truyện
              ngắn hơn, tắt tranh, hoặc <Link to={ROUTES.PARENT.BILLING} className="font-bold underline">nâng gói</Link> rồi vẽ thêm trong trang sửa truyện.
            </p>
          )}
        </div>
      </div>
    ) : null;

  const topicSection = (
    <Section
      step={1}
      title={entry === "topic" ? "Chọn chuyện mẫu" : "Chọn chuyện mẫu (không bắt buộc)"}
      hint={entry === "topic" ? "Chuyện mẫu do chuyên gia soạn, mỗi chuyện gắn một năng lực cảm xúc (CASEL)." : "Truyện tự viết không bắt buộc chọn chuyện mẫu."}
    >
      {topics.isLoading && <Loader2 className="animate-spin text-primary" />}
      {topics.error && <p className="text-sm text-danger">{topics.error.message}</p>}
      {suggestedTopicId && topics.data && (
        <p className="rounded-2xl bg-secondary-tint px-4 py-2.5 text-sm text-secondary-dark">
          {topics.data.some((t) => t.id === suggestedTopicId)
            ? "Đã chọn sẵn chuyện mẫu gợi ý từ Báo cáo EQ. Ba mẹ có thể đổi chuyện khác."
            : "Chuyện mẫu gợi ý không còn mở, ba mẹ chọn chuyện khác nhé."}
        </p>
      )}
      {topics.data && (
        <TopicPicker
          topics={topics.data}
          value={chosenTopicId}
          onChange={setTopicId}
          childAge={child?.age ?? null}
          childName={child?.name}
          allowNone={entry !== "topic"}
        />
      )}
    </Section>
  );

  const situationSection = (
    <Section step={1} title="Kể chuyện của bé" hint="Chuyện vừa xảy ra ở nhà, ở lớp… Càng cụ thể (ai, làm gì, bé phản ứng ra sao) truyện càng giống chuyện thật.">
      <label className="block">
        <span className="sr-only">Lời kể</span>
        <textarea
          value={situation}
          onChange={(e) => {
            setSituation(e.target.value);
            setError("");
          }}
          maxLength={SITUATION_MAX}
          rows={5}
          disabled={busy}
          className={fieldClass}
          placeholder="Kể lại chuyện đã xảy ra: ở đâu, có ai, chuyện gì diễn ra và bé đã phản ứng thế nào…"
        />
        <span className="mt-1 flex justify-between gap-3 text-xs text-navy/55">
          <span className={situationLength > 0 && situationLength < SITUATION_MIN ? "font-semibold text-danger" : ""}>
            {situationLength}/{SITUATION_MAX}
          </span>
        </span>
      </label>
      <p className="mt-2 text-xs text-navy/55">
        Người chưa có trong thẻ nhân vật sẽ được gọi chung (ví dụ “một bạn cùng lớp”). Muốn có tên riêng, hãy thêm nhân vật ở bước 2.
      </p>
      {error && (
        <p role="alert" className="text-sm font-semibold whitespace-pre-line text-danger">
          {error}
        </p>
      )}
      {mentioned.length > 0 && (
        <ul className="mt-3 space-y-2" aria-live="polite">
          {mentioned.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-secondary-tint px-4 py-2.5 text-sm text-secondary-dark">
              <span className="flex-1">
                Lời kể có nhắc <strong>{c.name}</strong> nhưng chưa chọn làm nhân vật.
              </span>
              <Button size="sm" onClick={() => toggleCharacter(c.id)} disabled={atMax}>
                Thêm vào truyện
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDismissedMentions((ids) => [...ids, c.id])}>
                Bỏ qua
              </Button>
            </li>
          ))}
          {atMax && <li className="text-xs text-navy/55">Truyện đã đủ {maxCharacters} nhân vật, bỏ bớt một nhân vật để thêm.</li>}
        </ul>
      )}
    </Section>
  );

  const confirmView = analysis && (
    <section className="card space-y-5 p-6" aria-live="polite">
      <div>
        <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-secondary-dark">
          <Sparkles size={16} /> Bé sẽ tập gì
        </p>
        <h2 className="text-xl">Ba mẹ xem lại trước khi tạo truyện</h2>
      </div>
      <dl className="space-y-4">
        <div>
          <dt className="font-display font-bold">Truyện của {mainName}:</dt>
          <dd className={`mt-0.5 text-navy/80 ${analysis.momentSummary ? "" : "line-clamp-3 whitespace-pre-line"}`}>
            {analysis.momentSummary ?? situation.trim()}
          </dd>
        </div>
        <div>
          <dt className="font-display font-bold">{mainName} sẽ tập:</dt>
          <dd className="mt-1.5">
            <ul className="space-y-2">
              {sortedSkills.map((s) => (
                <li key={s.id} className="rounded-2xl bg-surface px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <CaselTag competency={s.skill?.caselCode} short className="bg-secondary-tint" />
                    <span className="font-semibold">{s.nameVi}</span>
                    {SKILL_SOURCE[s.source] && <span className="text-xs text-navy/50">· {SKILL_SOURCE[s.source]}</span>}
                  </div>
                  {s.descriptionVi && <p className="mt-1 text-sm text-navy/65">{s.descriptionVi}</p>}
                </li>
              ))}
            </ul>
          </dd>
        </div>
        {analysis.seedEvent && (
          <div className="rounded-2xl bg-primary-tint px-4 py-3">
            <dt className="font-display font-bold">Truyện sẽ thêm:</dt>
            <dd className="mt-0.5">{analysis.seedEvent}</dd>
            <dd className="mt-1 text-xs text-navy/60">
              AI thêm tình tiết nhỏ này để bé có dịp tập kỹ năng. Phần còn lại giữ đúng chuyện ba mẹ kể.
            </dd>
          </div>
        )}
      </dl>

      <div className="text-sm text-navy/65">{costNote}</div>
      {imageNotice}

      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" icon={Sparkles} loading={submitting} onClick={() => createFamily(true)} disabled={busy || notEnough}>
          Tạo truyện
        </Button>
        <Button size="lg" variant="secondary" onClick={() => setPicking(true)} disabled={busy}>
          Đổi kỹ năng
        </Button>
        <Button size="lg" variant="secondary" onClick={() => createFamily(false)} disabled={busy || notEnough}>
          Chỉ kể truyện, không chấm điểm
        </Button>
        <Button
          size="lg"
          variant="ghost"
          onClick={() => goBack(0)}
          disabled={busy}
        >
          Sửa lời kể
        </Button>
      </div>
      <p className="text-xs text-navy/55">
        “Chỉ kể truyện”: truyện vẫn bám chuyện ba mẹ kể nhưng không có câu hỏi chấm điểm, chỉ có câu suy ngẫm cuối truyện. Credit chỉ bị trừ khi ba mẹ tạo truyện.
      </p>
      {analyze.isPending && (
        <p className="flex items-center gap-2 text-sm font-semibold text-secondary-dark">
          <Loader2 size={16} className="animate-spin" /> Đang đọc lại chuyện với kỹ năng ba mẹ chọn… (thường 10–30 giây)
        </p>
      )}
      {error && <p role="alert" className="text-sm font-semibold whitespace-pre-line text-danger">{error}</p>}
    </section>
  );

  // Khung tóm tắt cạnh wizard: lựa chọn hiện tại + credit (dưới form khi màn hẹp)
  const nameOf = (id) => (characters.data ?? []).find((c) => c.id === id)?.name;
  const topicTitle = (topics.data ?? []).find((t) => t.id === chosenTopicId)?.title;
  const lengthMeta = AI_LENGTHS.find((l) => l.value === length);
  const voiceText = !useTts ? "Tắt" : voice ? voiceLabel(voice) : suggestedVoice ? `Giọng của ${mainChild.name}` : "Giọng mặc định";
  const summaryRows = [
    entry === "family"
      ? ["Câu chuyện", situation.trim() || "—"]
      : ["Chuyện mẫu", topicTitle ?? (entry === "topic" ? "—" : "Không chọn")],
    ["Nhân vật", selected.length ? [mainId, ...selected.filter((id) => id !== mainId)].map((id) => (id === mainId ? `${nameOf(id)} (chính)` : nameOf(id))).join(", ") : "—"],
    ...(isAi ? [["Độ dài", lengthMeta ? `${lengthMeta.label} · ${priceOf(length)?.pages ?? lengthMeta.pages} trang` : "—"]] : []),
    ["Tên truyện", title.trim() || "—"],
    ["Giọng đọc", voiceText],
    ...(isAi ? [["Tranh AI", useAiImage ? "Bật" : "Tắt"]] : []),
  ];
  const summary = (
    <aside className="card space-y-4 p-5 lg:sticky lg:top-6" aria-label="Tóm tắt truyện">
      <h2 className="text-lg">Truyện của ba mẹ</h2>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
        {summaryRows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-navy/65">{label}</dt>
            <dd className="line-clamp-2 font-semibold break-words">{value}</dd>
          </div>
        ))}
      </dl>
      {isAi ? (
        <div className="space-y-1.5 rounded-2xl bg-primary-tint/60 p-4 text-sm">
          <div className="flex justify-between gap-3">
            <span>AI viết chữ</span>
            <span className="font-bold">{cost == null ? "…" : `${cost} credit`}</span>
          </div>
          {imagesMax > 0 && (
            <div className="flex justify-between gap-3">
              <span>Tranh AI</span>
              <span className="font-bold">tối đa {imagesMax} credit</span>
            </div>
          )}
          {afterCost != null && (
            <div className="flex justify-between gap-3 border-t border-primary/20 pt-1.5">
              <span>Số dư sau khi viết</span>
              <span className={`font-bold ${notEnough ? "text-danger" : "text-primary-dark"}`}>
                {creditBalance} → {afterCost} credit
              </span>
            </div>
          )}
        </div>
      ) : (
        <p className="rounded-2xl bg-surface p-4 text-sm">Truyện tự viết không dùng credit.</p>
      )}
      <p className="text-xs text-navy/65">Chưa trừ credit cho tới bước cuối. Nếu AI viết lỗi, credit được hoàn lại.</p>
    </aside>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-10">
      <Link to={ROUTES.PARENT.STUDIO} className="group inline-flex items-center gap-1.5 rounded-full py-1 pr-2 text-sm font-semibold text-navy/60 transition hover:text-primary-dark">
        <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" /> Truyện của ba mẹ
      </Link>
      <h1 className="text-3xl">Sáng tác truyện mới</h1>

      {!entry ? (
        <section className="space-y-4">
          <h2 className="text-lg">Ba mẹ muốn bắt đầu thế nào?</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {ENTRIES.map(({ value, icon: Icon, title: label, text, note }, i) => (
              <button
                key={value}
                type="button"
                onClick={() => pickEntry(value)}
                aria-label={label}
                style={{ "--i": i }}
                className="group flex animate-rise cursor-pointer flex-col gap-2 rounded-card border-[1.5px] border-navy/12 bg-white p-5 text-left shadow-low transition duration-300 ease-(--ease-out-soft) stagger hover:-translate-y-1 hover:border-primary/60 hover:shadow-mid active:translate-y-0 active:scale-[0.99]"
              >
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-tint text-primary-dark transition-colors duration-300 group-hover:bg-primary group-hover:text-white">
                  <Icon size={21} />
                </span>
                <p className="mt-1 font-display text-lg font-bold">{label}</p>
                <p className="text-sm leading-relaxed text-navy/60">{text}</p>
                <p className="text-xs font-semibold text-secondary-dark">{note}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-sm font-bold text-primary-dark">
                  Chọn cách này <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          <ol aria-label="Các bước tạo truyện" className="flex flex-wrap gap-2">
            <li>
              <button
                type="button"
                onClick={() => pickEntry(null)}
                disabled={busy}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-navy/10 bg-white px-4 py-2 text-sm font-bold text-secondary-dark transition hover:border-primary/50 disabled:cursor-default"
                title="Đổi cách tạo"
              >
                {EntryIcon && <EntryIcon size={16} aria-hidden="true" />} {entryMeta?.title} <span className="font-semibold text-navy/55">· Đổi</span>
              </button>
            </li>
            {steps.map((s, i) => {
              const done = i < stepIndex;
              const current = i === stepIndex;
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => goBack(i)}
                    disabled={!done || busy}
                    aria-current={current ? "step" : undefined}
                    className={`flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition ${
                      current
                        ? "bg-primary text-white shadow-low"
                        : done
                          ? "cursor-pointer border border-navy/10 bg-white text-secondary-dark hover:border-primary/50"
                          : "bg-navy/[0.05] text-navy/55"
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 place-items-center rounded-full text-xs ${
                        current ? "bg-white text-primary-dark" : done ? "bg-secondary-tint" : "bg-white"
                      }`}
                    >
                      {done ? <Check size={14} aria-hidden="true" /> : i + 1}
                    </span>
                    {s.label}
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-5">
              {step === "review" && entry === "family" ? (
                analysis ? (
                  confirmView
                ) : (
                  <section className="card space-y-4 p-6">
                    <h2 className="text-xl">Xem bé sẽ tập gì</h2>
                    <p className="text-sm text-navy/65">AI đọc lại lời kể để tìm khoảnh khắc cho bé tập. Chưa trừ credit.</p>
                    <Button size="lg" iconRight={ArrowRight} loading={analyze.isPending} onClick={() => runAnalyze()} disabled={busy}>
                      Xem bé sẽ tập gì
                    </Button>
                    {error && <p role="alert" className="text-sm font-semibold whitespace-pre-line text-danger">{error}</p>}
                  </section>
                )
              ) : (
                <>
                  {step === "story" && situationSection}
                  {step === "topic" && topicSection}

                  {step === "characters" && (
                    <Section step={stepIndex + 1} title="Chọn nhân vật" hint={`Chọn tối đa ${maxCharacters} nhân vật xuất hiện trong truyện và một nhân vật chính (thường là bé).`}>
                      <p className="text-sm font-bold text-primary-dark">
                        Đã chọn {selected.length}/{maxCharacters}
                      </p>
                      {characters.isLoading && <Loader2 className="animate-spin text-primary" />}
                      <div role="group" aria-label="Nhân vật trong truyện" className="grid gap-3 sm:grid-cols-2">
                        {characterChoices.map((c) => (
                          <ChoiceCard
                            key={c.id}
                            multiple
                            compact
                            selected={selected.includes(c.id)}
                            disabled={atMax && !selected.includes(c.id)}
                            onClick={() => toggleCharacter(c.id)}
                            aria-label={`Chọn ${c.name}`}
                            title={
                              <span className="flex flex-wrap items-center gap-1.5">
                                <CharacterThumb character={c} />
                                {c.name}
                                {c.childId && <span className="text-xs font-semibold text-secondary-dark">(con)</span>}
                                {mainId === c.id && (
                                  <Badge tone="solidPrimary" size="sm">
                                    Nhân vật chính
                                  </Badge>
                                )}
                              </span>
                            }
                            description={<span className="line-clamp-2 text-xs">{c.appearance}</span>}
                          />
                        ))}
                        <button
                          type="button"
                          onClick={() => setShowNewCharacter(true)}
                          className="group flex min-h-20 cursor-pointer items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-navy/20 bg-white/60 p-4 text-sm font-bold text-navy/60 transition duration-200 hover:border-primary hover:bg-primary-tint/40 hover:text-primary-dark active:scale-[0.99]"
                        >
                          <span className="grid h-7 w-7 place-items-center rounded-full bg-navy/[0.06] transition group-hover:bg-primary group-hover:text-white">
                            <Plus size={16} />
                          </span>
                          Thêm nhân vật
                        </button>
                      </div>
                      {selected.length > 1 && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-surface/70 px-4 py-3">
                          <span className="text-sm font-semibold">Nhân vật chính</span>
                          <SegmentedControl
                            value={mainId}
                            onChange={setMainId}
                            label="Nhân vật chính"
                            size="sm"
                            items={selected.map((id) => ({ value: id, label: (characters.data ?? []).find((c) => c.id === id)?.name ?? "…" }))}
                          />
                        </div>
                      )}
                    </Section>
                  )}

                  {step === "length" && (
                    <Section step={stepIndex + 1} title="Độ dài truyện" hint="AI viết cả truyện một lần, ba mẹ xem và sửa lại.">
                      <div role="radiogroup" aria-label="Độ dài truyện" className="grid grid-cols-3 gap-3">
                        {AI_LENGTHS.map((l) => (
                          <ChoiceCard
                            key={l.value}
                            compact
                            selected={length === l.value}
                            onClick={() => setLength(l.value)}
                            title={l.label}
                            description={`${priceOf(l.value)?.pages ?? l.pages} trang`}
                            footer={priceOf(l.value)?.credits != null && <span className="text-primary-dark">{priceOf(l.value).credits} credit</span>}
                          />
                        ))}
                      </div>
                    </Section>
                  )}

                  {step === "settings" && (
                    <Section step={stepIndex + 1} title="Tên truyện & giọng đọc">
                      <label className="block">
                        <span className="mb-1.5 block text-sm font-semibold">Tên truyện</span>
                        <input
                          value={title}
                          onChange={(e) => {
                            setTitle(e.target.value);
                            setError("");
                          }}
                          maxLength={200}
                          disabled={busy}
                          className={fieldClass}
                          placeholder="Nhập tên truyện"
                        />
                      </label>
                      <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-4">
                        <div>
                          <p className="font-semibold">Giọng đọc kể truyện</p>
                          <p className="text-sm text-navy/65">Đọc cả lời kể, câu hỏi, gợi ý và phản hồi cho bé</p>
                        </div>
                        <Switch checked={useTts} onChange={setUseTts} label="Giọng đọc kể truyện" />
                      </div>
                      {useTts && (
                        <div className="space-y-2">
                          <p className="text-sm font-semibold">Chọn giọng đọc</p>
                          <VoicePicker
                            value={voice}
                            onChange={setVoice}
                            defaultOption={suggestedVoice ? `Giọng đã chọn cho ${mainChild.name} (${voiceLabel(suggestedVoice)})` : "Giọng mặc định"}
                            defaultHint={suggestedVoice ? "Theo cài đặt trong hồ sơ của bé" : "Đặt giọng riêng cho từng bé ở trang Bé nhà mình"}
                          />
                        </div>
                      )}
                      <div className={`flex items-center justify-between gap-3 rounded-2xl bg-surface p-4 ${isAi ? "" : "opacity-60"}`}>
                        <div>
                          <p className="font-semibold">Tranh minh họa bằng AI</p>
                          <p className="text-sm text-navy/65">
                            {!isAi
                              ? "Hiện chỉ dành cho truyện AI viết"
                              : imageCosts
                                ? `AI vẽ ${imageCosts.maxScenes > 1 ? `tối đa ${imageCosts.maxScenes} cảnh` : "cảnh"} (${imageCosts.scene} credit/cảnh)${
                                    missingPortraits ? ` + ${missingPortraits} chân dung còn thiếu (${imageCosts.characterPortrait} credit/chân dung)` : ""
                                  }, vẽ sau khi chữ xong`
                                : "AI vẽ tranh cho từng cảnh sau khi viết xong chữ"}
                          </p>
                        </div>
                        <Switch checked={isAi && useAiImage} onChange={setUseAiImage} label="Tranh minh họa bằng AI" disabled={!isAi} />
                      </div>
                      {imageNotice}
                    </Section>
                  )}

                  {step === "review" && (
                    <section className="card space-y-4 p-5 md:p-6">
                      <div>
                        <h2 className="text-xl">Xem lại trước khi tạo</h2>
                        <p className="mt-0.5 text-sm text-navy/65">Ba mẹ kiểm tra các lựa chọn trong khung tóm tắt. Bấm vào một bước ở trên để sửa.</p>
                      </div>
                      <div className="text-sm text-navy/65">
                        {isAi ? costNote : "Truyện tự viết không dùng credit và không tính vào báo cáo EQ."}
                      </div>
                      {imageNotice}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy/[0.06] pt-4">
                        <Button variant="secondary" icon={ArrowLeft} onClick={() => goBack(stepIndex - 1)} disabled={busy}>
                          Quay lại
                        </Button>
                        <Button size="lg" icon={Sparkles} loading={submitting} onClick={submit} disabled={busy || notEnough}>
                          {isAi ? "Tạo & cho AI viết" : "Tạo truyện"}
                        </Button>
                      </div>
                      {error && <p role="alert" className="text-sm font-semibold whitespace-pre-line text-danger">{error}</p>}
                    </section>
                  )}

                  {step !== "review" && (
                    <div className="card space-y-3 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {stepIndex > 0 ? (
                          <Button variant="secondary" icon={ArrowLeft} onClick={() => goBack(stepIndex - 1)} disabled={busy}>
                            {steps[stepIndex - 1].label}
                          </Button>
                        ) : (
                          <span />
                        )}
                        <Button size="lg" iconRight={ArrowRight} loading={analyze.isPending || checkText.isPending} onClick={goNext} disabled={busy}>
                          {isLastBeforeReview && entry === "family" ? "Xem bé sẽ tập gì" : `Tiếp: ${steps[stepIndex + 1]?.label}`}
                        </Button>
                      </div>
                      {isLastBeforeReview && entry === "family" && !analyze.isPending && (
                        <p className="text-sm text-navy/65">Bước tiếp theo chỉ đọc chuyện để xem bé sẽ tập gì — chưa trừ credit.</p>
                      )}
                      {analyze.isPending && (
                        <p className="flex items-center gap-2 rounded-2xl bg-secondary-tint px-4 py-2.5 text-sm font-semibold text-secondary-dark">
                          <Loader2 size={16} className="animate-spin" /> Đang đọc chuyện của ba mẹ để tìm khoảnh khắc cho bé tập… thường mất 10–30 giây.
                        </p>
                      )}
                      {/* Bước kể chuyện báo lỗi ngay dưới ô lời kể (situationSection) */}
                      {error && step !== "story" && (
                        <p role="alert" className="text-sm font-semibold whitespace-pre-line text-danger">
                          {error}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {summary}
          </div>
        </>
      )}

      <NewCharacterModal
        open={showNewCharacter}
        onClose={() => setShowNewCharacter(false)}
        onCreated={(character) => {
          setShowNewCharacter(false);
          toggleCharacter(character.id);
          toast.success(`Đã thêm ${character.name}`);
        }}
      />
      {picking && (
        <SubSkillPicker
          initial={sortedSkills.map((s) => s.id)}
          busy={analyze.isPending}
          onClose={() => !analyze.isPending && setPicking(false)}
          onConfirm={(ids) => runAnalyze(ids)}
        />
      )}
    </div>
  );
}

export default CreateStoryPage;
