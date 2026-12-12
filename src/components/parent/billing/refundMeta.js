// Trạng thái hoàn tiền của mục truyện trong GET /payments/orders (Đơn mua, menu ⋯ Tủ sách, Chợ truyện).

export const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString("vi-VN") : "");

/** Số ngày còn lại tới hạn (làm tròn lên, tối thiểu 0). */
export const daysLeft = (iso, now = Date.now()) => Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 86_400_000));

export const REFUND_STATUS = {
  pending: { label: "Đang chờ hoàn tiền", tone: "bg-primary-tint text-primary-dark" },
  approved: { label: "Đã hoàn tiền", tone: "bg-secondary-tint text-secondary-dark" },
  rejected: { label: "Không được hoàn", tone: "bg-danger-tint text-danger" },
};

/** Trạng thái hoàn tiền của một mục truyện → { key, label } (dùng cho menu ⋯, Chợ truyện, Đơn mua). */
export function refundState(item) {
  if (!item) return null;
  if (item.refund) return { key: item.refund.status, label: REFUND_STATUS[item.refund.status]?.label ?? "" };
  if (item.refundable) {
    const d = daysLeft(item.deadline);
    return { key: "open", label: `${d > 0 ? `Còn ${d} ngày` : "Hết hạn hôm nay"} · đến ${formatDate(item.deadline)}` };
  }
  if (item.reason === "expired") return { key: "expired", label: `Hết hạn từ ${formatDate(item.deadline)}` };
  return { key: "none", label: "Không áp dụng" };
}
