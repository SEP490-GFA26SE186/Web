import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, FilePlus2, Info, Loader2, Lock, Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "../../../components/ui";
import Switch from "../../../components/common/Switch";
import { ROUTES } from "../../../constants/routes";
import { createListingVersion, createVersionDraft, discardVersionDraft, getVersionDraft } from "../../../services/sellingService";
import { toast } from "../../../stores/toastStore";
import { formatListingPrice } from "../../../utils/format";
import { versionLabel } from "../../../utils/listingVersions";
import { DIFF_STATUS } from "../../../constants/moderation";
import DiffPageRow from "../../../components/parent/selling/DiffPageRow";

const field = "w-full rounded-card border-2 border-outline px-4 py-2.5 focus:border-primary focus:outline-none";
const PRICE_MIN = 5000;
const PRICE_MAX = 500000;
const priceError = (v) => {
  if (v === "" || !Number.isInteger(v)) return "Nhập giá bằng số (đồng).";
  if (v < PRICE_MIN || v > PRICE_MAX) return "Giá từ 5.000đ đến 500.000đ, hoặc chọn Miễn phí.";
  if (v % 1000 !== 0) return "Giá phải là bội số của 1.000đ.";
  return null;
};

const STEPS = ["Sửa nội dung", "Xem thay đổi", "Thông tin bán & gửi duyệt"];

function Stepper({ step }) {
  return (
    <ol className="card flex flex-wrap items-center gap-3 px-5 py-4" aria-label="Các bước cập nhật phiên bản">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const active = n === step;
        return (
          <li key={label} className="flex flex-1 items-center gap-3" aria-current={active ? "step" : undefined}>
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${
                done ? "bg-secondary-tint text-secondary-dark" : active ? "bg-primary text-white" : "bg-navy-tint text-navy/60"
              }`}
            >
              {done ? <Check size={16} /> : n}
            </span>
            <span className={`text-sm font-bold ${active ? "text-navy" : done ? "text-secondary-dark" : "text-navy/60"}`}>{label}</span>
            {n < STEPS.length && <span className={`hidden h-0.5 flex-1 rounded sm:block ${done ? "bg-secondary/50" : "bg-outline"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function SummaryTiles({ summary }) {
  const tiles = [
    ["edited", "trang đã sửa"],
    ["added", "trang mới"],
    ["removed", "trang bị bỏ"],
    ["unchanged", "trang giữ nguyên"],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map(([k, label]) => (
        <div key={k} className={`rounded-2xl px-4 py-3 ${DIFF_STATUS[k].tone}`}>
          <p className="text-2xl font-extrabold">{summary[k]}</p>
          <p className="text-sm font-bold">{label}</p>
        </div>
      ))}
    </div>
  );
}

function StepEdit({ data, listingId, onNext }) {
  const queryClient = useQueryClient();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const refresh = (next) => queryClient.setQueryData(["selling", "draft", listingId], next);
  const create = useMutation({
    mutationFn: (fromListingId) => createVersionDraft(listingId, fromListingId),
    onSuccess: (next) => {
      refresh(next);
      toast.success("Đã tạo bản nháp — truyện của nhà và bản đang bán không bị ảnh hưởng");
    },
    onError: (e) => toast.error(e.message),
  });
  const discard = useMutation({
    mutationFn: () => discardVersionDraft(listingId),
    onSuccess: (next) => {
      refresh(next);
      setConfirmDiscard(false);
      toast.success("Đã bỏ bản nháp");
    },
    onError: (e) => toast.error(e.message),
  });
  const { draft, diff, live, returnedVersion, nextVersionNo } = data;

  if (!draft) {
    return (
      <section className="card space-y-4 p-6">
        <h2 className="text-xl">Tạo bản nháp cho {versionLabel(nextVersionNo)}</h2>
        <p className="text-navy/75">
          Bản nháp là một bản sao riêng của {versionLabel(live.versionNo)} để ba mẹ sửa. <b>Truyện của nhà</b> (bé đang đọc) và <b>bản đang bán</b> (người
          mua đang đọc) đều giữ nguyên.
        </p>
        {returnedVersion && (
          <div className="rounded-2xl bg-danger-tint/60 px-4 py-3 text-sm text-navy">
            <p className="font-bold text-danger">{returnedVersion.status === "rejected" ? "Lần gửi trước bị từ chối" : "Lần gửi trước cần sửa"}</p>
            {returnedVersion.comment && <p className="mt-1">Chuyên gia: {returnedVersion.comment}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {returnedVersion && (
            <button type="button" className="btn-primary" disabled={create.isPending} onClick={() => create.mutate(returnedVersion.listingId)}>
              {create.isPending ? <Loader2 size={16} className="animate-spin" /> : <Pencil size={16} />} Sửa tiếp bản vừa bị trả về
            </button>
          )}
          <button type="button" className={returnedVersion ? "btn-ghost" : "btn-primary"} disabled={create.isPending} onClick={() => create.mutate()}>
            {create.isPending && !returnedVersion ? <Loader2 size={16} className="animate-spin" /> : <FilePlus2 size={16} />} Tạo bản nháp từ {versionLabel(live.versionNo)}
          </button>
        </div>
      </section>
    );
  }

  const ready = !!draft.reviewedAt;
  const changed = diff?.summary.changed;
  return (
    <section className="card space-y-4 p-6">
      <h2 className="text-xl">Sửa nội dung cho {versionLabel(nextVersionNo)}</h2>
      <p className="text-navy/75">Mở trình sửa, chỉnh các trang cần thay đổi rồi bấm <b>Hoàn tất</b>. Bản nháp tách riêng nên truyện của nhà và bản đang bán không đổi.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={`rounded-2xl px-4 py-3 ${ready ? "bg-secondary-tint text-secondary-dark" : "bg-primary-tint text-primary-dark"}`}>
          <p className="text-xs font-extrabold uppercase tracking-wide">Bản nháp</p>
          <p className="mt-1 font-bold">{ready ? "✓ Đã hoàn tất" : "Chưa hoàn tất — sửa xong bấm Hoàn tất"}</p>
        </div>
        <div className={`rounded-2xl px-4 py-3 ${changed ? "bg-primary-tint text-primary-dark" : "bg-navy-tint text-navy/70"}`}>
          <p className="text-xs font-extrabold uppercase tracking-wide">So với {versionLabel(live.versionNo)}</p>
          <p className="mt-1 font-bold">
            {changed ? `${diff.summary.edited} trang đã sửa · ${diff.summary.added} trang mới · ${diff.summary.removed} trang bị bỏ` : "Chưa có thay đổi nào"}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap gap-2">
          <Link to={ROUTES.PARENT.studioDraft(draft.id, listingId)} className="btn-ghost">
            <Pencil size={16} /> Mở trình sửa truyện
          </Link>
          <button type="button" className="btn-ghost text-danger" onClick={() => setConfirmDiscard(true)}>
            <Trash2 size={16} /> Bỏ bản nháp
          </button>
        </div>
        <button type="button" className="btn-primary" disabled={!ready || !changed} onClick={onNext}>
          Tiếp tục: Xem thay đổi <ArrowRight size={16} />
        </button>
      </div>
      {(!ready || !changed) && (
        <p className="text-right text-sm text-navy/60">{!changed ? "Sửa ít nhất một trang để tiếp tục." : "Bấm Hoàn tất trong trình sửa để tiếp tục."}</p>
      )}
      <ConfirmDialog
        open={confirmDiscard}
        title="Bỏ bản nháp?"
        description="Các chỉnh sửa trong bản nháp sẽ mất. Truyện của nhà và bản đang bán không bị ảnh hưởng."
        confirmLabel="Bỏ bản nháp"
        tone="danger"
        loading={discard.isPending}
        onConfirm={() => discard.mutate()}
        onClose={() => setConfirmDiscard(false)}
      />
    </section>
  );
}

function StepReview({ data, onBack, onNext }) {
  const [onlyChanged, setOnlyChanged] = useState(true);
  const { draft, diff, live, nextVersionNo } = data;
  const textOf = new Map(draft.pages.map((p) => [p.id, p.contentText]));
  const rows = onlyChanged ? diff.pages.filter((p) => p.status !== "unchanged") : diff.pages;
  const firstChanged = rows.findIndex((p) => p.status !== "unchanged");
  return (
    <div className="space-y-4">
      <SummaryTiles summary={diff.summary} />
      <section className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 px-5 py-3" role="group" aria-label="Lọc trang">
          <button type="button" onClick={() => setOnlyChanged(true)} aria-pressed={onlyChanged} className={`rounded-full px-4 py-1.5 text-sm font-bold ${onlyChanged ? "bg-navy text-white" : "bg-navy-tint text-navy/70"}`}>
            Chỉ trang có thay đổi
          </button>
          <button type="button" onClick={() => setOnlyChanged(false)} aria-pressed={!onlyChanged} className={`rounded-full px-4 py-1.5 text-sm font-bold ${!onlyChanged ? "bg-navy text-white" : "bg-navy-tint text-navy/70"}`}>
            Tất cả {diff.pages.length} trang
          </button>
        </div>
        <ul className="border-t border-outline">
          {rows.map((p, i) => (
            <DiffPageRow
              key={`${p.pageId ?? "x"}-${p.previousPageId ?? "y"}`}
              page={p}
              newText={textOf.get(p.pageId)}
              characters={draft.characters}
              beforeLabel={`${versionLabel(live.versionNo)} (đang bán)`}
              afterLabel={`${versionLabel(nextVersionNo)} (mới)`}
              defaultOpen={i === firstChanged}
            />
          ))}
        </ul>
      </section>
      <div className="flex justify-between">
        <button type="button" className="btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} /> Quay lại sửa
        </button>
        <button type="button" className="btn-primary" onClick={onNext}>
          Tiếp tục: Thông tin bán <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

function StepSell({ data, listingId, onBack }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { draft, live, nextVersionNo, returnedVersion } = data;
  // Soan lai sau khi bi tra ve: dien gia / mo ta cua lan gui do, khong phai cua ban dang ban
  const base = returnedVersion ?? live;
  const [form, setForm] = useState({ description: base.description ?? "", free: base.priceVnd === 0, price: base.priceVnd ? String(base.priceVnd) : "" });
  const [aliases, setAliases] = useState(Object.fromEntries(draft.characters.map((c) => [c.token, c.name ?? ""])));
  const [errors, setErrors] = useState({});
  const send = useMutation({ mutationFn: (body) => createListingVersion(listingId, body) });

  const submit = (e) => {
    e.preventDefault();
    const priceVnd = form.free ? 0 : form.price === "" ? "" : Number(form.price);
    const msg = form.free ? null : priceError(priceVnd);
    if (msg) return setErrors({ "listing.priceVnd": msg });
    setErrors({});
    send.mutate(
      {
        description: form.description || undefined,
        priceVnd,
        aliases: draft.characters.filter((c) => aliases[c.token]?.trim()).map((c) => ({ token: c.token, aliasName: aliases[c.token].trim() })),
      },
      {
        onSuccess: () => {
          toast.success(`Đã gửi ${versionLabel(nextVersionNo)} cho chuyên gia duyệt — các bản đang bán vẫn bán bình thường`);
          // Ban nhap da thanh phien ban cho duyet: bo cache, khong tai lai (API tra 409 khi dang co ban cho duyet)
          queryClient.removeQueries({ queryKey: ["selling", "draft", listingId] });
          queryClient.invalidateQueries({ queryKey: ["selling", "listings"] });
          navigate(ROUTES.PARENT.SELLING);
        },
        onError: (err) => {
          setErrors(Object.fromEntries((err.errors ?? []).map((x) => [x.path, x.message])));
          toast.error(err.message);
        },
      },
    );
  };
  const priceErr = errors["listing.priceVnd"] ?? errors.priceVnd;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <section className="card space-y-5 p-6">
          <div>
            <label htmlFor="v-title" className="mb-1 block text-sm font-bold">
              Tên truyện
            </label>
            <div className="relative">
              <input id="v-title" value={live.title} readOnly aria-describedby="v-title-help" className={`${field} bg-surface pr-11 text-navy/70`} />
              <Lock size={18} className="absolute right-4 top-3 text-navy/50" aria-label="Đã khoá" />
            </div>
            <p id="v-title-help" className="mt-1 text-sm text-navy/60">
              Giữ nguyên qua các phiên bản để người mua nhận ra đây là cùng một truyện. Muốn đổi tên, hãy đăng thành truyện mới.
            </p>
            {errors["listing.title"] && <p className="mt-1 text-sm text-danger">{errors["listing.title"]}</p>}
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Mô tả (không bắt buộc)</span>
            <textarea rows={3} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={field} />
          </label>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="v-price" className="text-sm font-bold">
                Giá (đồng)
              </label>
              <span className="flex items-center gap-2 text-sm font-semibold">
                Miễn phí <Switch checked={form.free} onChange={(free) => setForm({ ...form, free })} label="Miễn phí" />
              </span>
            </div>
            {!form.free && (
              <input id="v-price" type="number" inputMode="numeric" required min={PRICE_MIN} max={PRICE_MAX} step={1000} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} aria-invalid={!!priceErr} className={field} />
            )}
            <p className="text-xs text-navy/60">
              {versionLabel(live.versionNo)} đang bán {formatListingPrice(live.priceVnd)}. Từ 5.000đ đến 500.000đ, bội số 1.000đ.
            </p>
            {priceErr && <p className="text-sm text-danger">{priceErr}</p>}
          </div>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-bold">Tên nhân vật khi bán</legend>
            <p className="text-xs text-navy/60">Đổi tự do ở mỗi phiên bản. Để trống thì giữ tên hiện tại.</p>
            {draft.characters.map((c) => {
              const err = errors[`aliases.${c.token}`];
              return (
                <label key={c.token} className="flex flex-wrap items-center gap-3">
                  <span className="w-32 text-sm text-navy/70">
                    {c.name} {c.isMain && "(chính)"} →
                  </span>
                  <input maxLength={100} value={aliases[c.token] ?? ""} onChange={(e) => setAliases({ ...aliases, [c.token]: e.target.value })} aria-label={`Tên khi bán cho ${c.name}`} aria-invalid={!!err} className={`${field} min-w-40 flex-1`} />
                  {err && <span className="w-full text-sm text-danger">{err}</span>}
                </label>
              );
            })}
          </fieldset>
        </section>
        <aside className="space-y-3">
          <div className="rounded-card bg-secondary-tint p-5 text-sm leading-relaxed text-secondary-dark">
            <h3 className="mb-1 flex items-center gap-2 text-base">
              <Info size={18} /> Sau khi được duyệt
            </h3>
            {versionLabel(nextVersionNo)} được <b>bán song song</b> với các bản cũ. Người đã mua bản cũ vẫn giữ bản của họ; muốn bản mới thì mua riêng. Trên Chợ truyện
            mỗi bản có nhãn “Phiên bản N”.
          </div>
          <div className="card p-5 text-sm leading-relaxed text-navy/75">
            <h3 className="mb-1 text-base text-navy">Chuyên gia sẽ thấy</h3>
            Các trang đã sửa / trang mới so với {versionLabel(live.versionNo)}, và vẫn phải xem đủ mọi trang trước khi duyệt.
          </div>
        </aside>
      </div>
      <div className="flex justify-between">
        <button type="button" className="btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} /> Quay lại
        </button>
        <button type="submit" className="btn-primary" disabled={send.isPending}>
          {send.isPending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Gửi chuyên gia duyệt
        </button>
      </div>
    </form>
  );
}

// Cập nhật phiên bản truyện đang bán: 3 bước trên bản nháp riêng (BE /listings/:id/draft).
function VersionUpdatePage() {
  const { listingId } = useParams();
  const [params, setParams] = useSearchParams();
  const { data, isLoading, error } = useQuery({ queryKey: ["selling", "draft", listingId], queryFn: () => getVersionDraft(listingId), retry: false });

  if (isLoading) return <Loader2 size={32} className="animate-spin text-primary" />;
  if (error) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Link to={ROUTES.PARENT.SELLING} className="inline-flex items-center gap-1 text-sm font-semibold text-navy/60 hover:text-primary">
          <ArrowLeft size={16} /> Bán truyện
        </Link>
        <p className="card p-6 text-navy/80">{error.message}</p>
      </div>
    );
  }

  const ready = data.draft?.reviewedAt && data.diff?.summary.changed;
  const asked = Number(params.get("step")) || 1;
  const step = ready ? Math.min(Math.max(asked, 1), 3) : 1;
  const go = (n) => setParams(n > 1 ? { step: String(n) } : {});

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <p className="text-sm text-navy/60">
        <Link to={ROUTES.PARENT.SELLING} className="font-semibold hover:text-primary">
          Bán truyện
        </Link>{" "}
        / {data.live.title} / Cập nhật phiên bản
      </p>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Cập nhật {versionLabel(data.nextVersionNo).toLowerCase()}</h1>
          <p className="mt-1 text-navy/60">
            “{data.live.title}” · đang bán {versionLabel(data.live.versionNo).toLowerCase()} ({formatListingPrice(data.live.priceVnd)}, {data.live.purchaseCount} lượt mua)
          </p>
        </div>
      </div>
      <Stepper step={step} />
      {step === 1 && <StepEdit data={data} listingId={listingId} onNext={() => go(2)} />}
      {step === 2 && <StepReview data={data} onBack={() => go(1)} onNext={() => go(3)} />}
      {step === 3 && <StepSell data={data} listingId={listingId} onBack={() => go(2)} />}
    </div>
  );
}

export default VersionUpdatePage;
