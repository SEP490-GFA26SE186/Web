import { useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import Modal from "../../components/common/Modal";
import Switch from "../../components/common/Switch";
import SettingsGroup from "../../components/admin/SettingsGroup";
import { LoadState, PageHeader } from "../../components/admin/AdminUi";
import { fieldClass, money } from "../../components/admin/adminFormat";
import { useAdminPlans, useCreatePlan, useUpdatePlan } from "../../hooks/useAdmin";
import { toast } from "../../stores/toastStore";

// Gói credit (BE 2026-12-07): mua một lần, credit không hết hạn. Gói FREE = số credit tặng khi đăng ký (một lần),
// giá luôn 0đ, không tắt được. Giới hạn số bé / nhân vật theo hạng tài khoản nằm ở cài đặt nhóm `account`.
function PlanModal({ plan, onClose }) {
  const isNew = !plan;
  const isFree = plan?.code === "FREE";
  const [form, setForm] = useState(plan ?? { code: "", name: "", priceVnd: 49000, credits: 20, isActive: true });
  const create = useCreatePlan();
  const update = useUpdatePlan();
  const pending = create.isPending || update.isPending;
  const set = (k, numeric) => (e) => setForm((f) => ({ ...f, [k]: numeric ? Number(e.target.value) : e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const body = { name: form.name, credits: form.credits, ...(!isFree && { priceVnd: form.priceVnd, isActive: form.isActive }) };
    const opts = { onSuccess: () => { toast.success(isNew ? "Đã tạo gói" : "Đã lưu gói"); onClose(); }, onError: (err) => toast.error(err.message) };
    if (isNew) create.mutate({ ...body, code: form.code }, opts);
    else update.mutate({ id: plan.id, ...body }, opts);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "Thêm gói credit" : `Sửa gói ${plan.name}`}
      description={
        isFree
          ? "Số credit tặng một lần cho tài khoản đăng ký sau khi lưu; tài khoản cũ giữ nguyên."
          : "Giá và số credit mới áp dụng cho lần mua sau; đơn cũ giữ nguyên giá đã trả và credit đã nhận."
      }
      footer={
        <>
          <button type="button" onClick={onClose} className="rounded-full bg-surface px-5 py-2.5 text-sm font-semibold hover:bg-outline">Hủy</button>
          <button type="submit" form="plan-form" disabled={pending} className="btn-primary py-2.5 text-sm">
            {pending && <Loader2 size={16} className="animate-spin" />} Lưu
          </button>
        </>
      }
    >
      <form id="plan-form" onSubmit={submit} className="space-y-3">
        {isNew && (
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Mã gói</span>
            <input required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} placeholder="Nhập mã gói (chữ in hoa, không dấu)" className={fieldClass} />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Tên gói</span>
          <input required minLength={2} value={form.name} onChange={set("name")} className={fieldClass} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Giá (đ)</span>
            <input type="number" min={0} value={form.priceVnd} onChange={set("priceVnd", true)} disabled={isFree} className={`${fieldClass} disabled:bg-surface`} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{isFree ? "Credit tặng khi đăng ký" : "Số credit"}</span>
            <input type="number" min={1} value={form.credits} onChange={set("credits", true)} className={fieldClass} />
          </label>
        </div>
        {!isFree && (
          <div className="flex flex-wrap gap-6 rounded-2xl bg-surface px-4 py-3 text-sm font-semibold">
            <span className="flex items-center gap-2">Đang mở bán <Switch checked={form.isActive} onChange={(isActive) => setForm((f) => ({ ...f, isActive }))} label="Đang mở bán" /></span>
          </div>
        )}
      </form>
    </Modal>
  );
}

// Gói tháng / năm trước khi đổi sang gói credit (BE migration 20261207000000_credit_packs đã tắt, giữ dòng vì
// order_items / subscriptions cũ trỏ tới). Không hiện trên UI quản lý gói.
const LEGACY_PLAN_CODES = ["FAMILY_MONTH", "FAMILY_YEAR"];

function PlanTable({ plans, onEdit, muted = false }) {
  return (
    <table className={`w-full min-w-[640px] text-sm ${muted ? "text-navy/55" : ""}`}>
      <thead className="border-b border-outline text-left text-xs text-navy/60">
        <tr><th className="px-5 py-3">Gói</th><th>Giá</th><th>Credit</th><th>Đã bán</th><th className="pr-5" /></tr>
      </thead>
      <tbody className="divide-y divide-outline">
        {plans.map((p) => (
          <tr key={p.id}>
            <td className="px-5 py-3">
              <p className="font-bold">{p.name}</p>
              <p className="text-xs text-navy/55">{p.code} • {p.kind === "free" ? "quà đăng ký (tặng một lần)" : muted ? "ngừng bán" : "gói credit"}</p>
            </td>
            <td>{p.kind === "free" ? "—" : money(p.priceVnd)}</td>
            <td>{p.credits}</td>
            <td>{p.kind === "free" ? "—" : p.sold}</td>
            <td className="pr-5 text-right">
              <button type="button" onClick={() => onEdit(p)} className="rounded-full p-2 text-navy/60 hover:bg-surface" aria-label={`Sửa gói ${p.name}`}>
                <Pencil size={16} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Gói & định giá: gói credit (giá, số credit), quyền theo hạng tài khoản, cấu hình chợ truyện + giám sát.
function PlansPage() {
  const { data: plans = [], isLoading, error } = useAdminPlans();
  const [editing, setEditing] = useState(null); // null | "new" | plan
  // Gói tháng / năm cũ ẩn hẳn; gói credit Admin tự tắt gom xuống dưới để bật lại được. Gói FREE luôn bật.
  const shown = plans.filter((p) => !LEGACY_PLAN_CODES.includes(p.code));
  const active = shown.filter((p) => p.isActive);
  const stopped = shown.filter((p) => !p.isActive);

  return (
    <div className="space-y-6">
      <PageHeader title="Gói & định giá" description="Gói credit mua một lần, credit không hết hạn. Mua gói có phí lần đầu mở tài khoản Gia đình vĩnh viễn. Thay đổi chỉ áp dụng cho giao dịch mới.">
        <button type="button" onClick={() => setEditing("new")} className="btn-primary">
          <Plus size={18} /> Thêm gói
        </button>
      </PageHeader>

      <section className="card overflow-x-auto">
        <LoadState isLoading={isLoading} error={error} empty={!plans.length} />
        {active.length > 0 && <PlanTable plans={active} onEdit={setEditing} />}
        {stopped.length > 0 && (
          <details className="border-t border-outline">
            <summary className="cursor-pointer px-5 py-3 text-sm font-semibold text-navy/60 hover:text-navy">
              Gói đã ngừng bán ({stopped.length})
            </summary>
            <p className="px-5 pb-2 text-xs text-navy/55">
              Gói đã tắt không hiện cho phụ huynh. Bật lại “Đang mở bán” nếu muốn bán tiếp.
            </p>
            <PlanTable plans={stopped} onEdit={setEditing} muted />
          </details>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="text-lg">Quyền tài khoản</h2>
        <p className="text-sm text-navy/60">Tài khoản Gia đình = đã mua ít nhất một gói credit có phí (mở vĩnh viễn, kèm quyền đăng bán).</p>
        <SettingsGroup group="account" />
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="text-lg">Chợ truyện & hoàn tiền</h2>
        <SettingsGroup group="market" />
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="text-lg">Giám sát nội dung</h2>
        <SettingsGroup group="moderation" />
      </section>

      {editing && <PlanModal plan={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export default PlansPage;
