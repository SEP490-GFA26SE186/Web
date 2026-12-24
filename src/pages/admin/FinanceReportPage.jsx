import { useState } from "react";
import { Loader2 } from "lucide-react";
import FinanceChart from "../../components/admin/FinanceChart";
import { LoadState, PageHeader, StatCard, Tabs } from "../../components/admin/AdminUi";
import { RANGES, money } from "../../components/admin/adminFormat";
import { useFinanceSummary } from "../../hooks/useAdmin";
import { formatNumber } from "../../utils/format";

function Revenue({ d }) {
  const r = d.revenue;
  const rows = [
    ["Doanh thu gói credit", r.planRevenue, "Nền tảng giữ 100%"],
    ["Doanh thu truyện (giá bán)", r.listingGross, "Khách trả cho truyện ở Chợ"],
    ["− Phần người bán", -r.sellerPayable, "Chốt theo tỉ lệ lúc mua"],
    ["= Hoa hồng nền tảng", r.commission, ""],
    ["Đã hoàn tiền (không tính vào trên)", r.refunded, ""],
  ];
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Khách đã trả" value={money(r.grossRevenue)} hint={`${formatNumber(r.orders)} mục thanh toán`} />
        <StatCard label="Phần nền tảng giữ" value={money(r.platformRevenue)} tone="text-primary-dark" />
        <StatCard label="Phải trả người bán" value={money(r.sellerPayable)} />
      </div>
      <section className="card space-y-3 p-5">
        <FinanceChart series={d.series} />
        <table className="w-full text-sm">
          <tbody className="divide-y divide-outline">
            {rows.map(([label, v, note]) => (
              <tr key={label}><td className="py-2">{label}</td><td className="py-2 text-right font-bold">{money(v)}</td><td className="py-2 pl-4 text-xs text-navy/55">{note}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

// Báo cáo doanh thu (/admin/finance/summary). Mục đối soát sổ cái đã ẩn (2026-12-24); API /admin/finance/reconciliation vẫn còn. Không có màn chi phí AI / lãi lỗ: chữ chạy Claude theo gói
// thuê bao, ảnh dùng free tier — chi phí biến đổi bằng 0 nên không tính được.
function FinanceReportPage() {
  const [range, setRange] = useState("30d");
  const { data, isLoading, isFetching, error } = useFinanceSummary(range);
  return (
    <div className="space-y-6">
      <PageHeader title="Báo cáo doanh thu" description="Doanh thu gói credit và chợ truyện theo ngày; hoàn tiền đã trừ.">
        {isFetching && !isLoading && <Loader2 size={16} className="animate-spin text-primary" />}
        <Tabs value={range} onChange={setRange} items={RANGES} label="Khoảng thời gian" />
      </PageHeader>
      <LoadState isLoading={isLoading} error={error} />
      {data && <Revenue d={data} />}
    </div>
  );
}

export default FinanceReportPage;
