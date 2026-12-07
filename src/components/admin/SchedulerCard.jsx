import { useState } from "react";
import { FastForward, Timer } from "lucide-react";
import { Button, Card, CardHeader, KeyValueList, SegmentedControl } from "../ui";
import { useRunScheduler, useSchedulerInfo } from "../../hooks/useAdmin";
import { toast } from "../../stores/toastStore";
import { formatNumber } from "../../utils/format";

const stamp = (iso) =>
  new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit", day: "2-digit", month: "2-digit" });

const DAY_ITEMS = [
  { value: "0", label: "Giờ thật" },
  { value: "1", label: "+1 ngày" },
  { value: "3", label: "+3 ngày" },
  { value: "7", label: "+7 ngày" },
];

// Chạy tay một lượt tác vụ định kỳ (POST /admin/scheduler/run). Hệ thống vẫn tự chạy mỗi 15 phút.
// Tua thời gian chỉ hiện khi máy chủ bật SCHEDULER_TIME_TRAVEL.
function SchedulerCard({ index = 6 }) {
  const [forceAudit, setForceAudit] = useState(false);
  const [days, setDays] = useState("0");
  const [result, setResult] = useState(null);
  const { data: info } = useSchedulerInfo();
  const run = useRunScheduler();
  const timeTravel = Boolean(info?.timeTravelEnabled);
  const advanceDays = timeTravel ? Number(days) : 0;

  const onRun = () =>
    run.mutate(
      { forceAudit, advanceDays },
      {
        onSuccess: (r) => {
          setResult(r);
          const total = r.ordersExpired + r.earningsReleased + r.auditsCreated;
          toast.success(total ? "Đã chạy chu kỳ hệ thống" : "Đã chạy chu kỳ — không có việc nào đến hạn");
        },
        onError: (e) => toast.error(e.message),
      },
    );

  return (
    <Card reveal index={index}>
      <CardHeader
        title="Tác vụ định kỳ"
        description="Hệ thống tự chạy mỗi 15 phút: đóng đơn quá hạn thanh toán, mở khoá doanh thu hết thời gian giữ, chọn truyện kiểm tra ngẫu nhiên. Bấm để chạy ngay."
        className="mb-4"
      />
      {timeTravel && (
        <div className="mb-4 space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-navy">
            <FastForward size={16} /> Tua thời gian
          </p>
          <SegmentedControl label="Tua thời gian" size="sm" value={days} onChange={setDays} items={DAY_ITEMS} />
          {advanceDays > 0 && (
            <p className="text-xs text-navy/60">
              Chạy như thể đã sau {advanceDays} ngày: mở khoá mọi doanh thu đến hạn và đóng mọi đơn chờ sẽ hết hạn trong {advanceDays} ngày tới.
              Kiểm tra ngẫu nhiên vẫn theo giờ thật.
            </p>
          )}
        </div>
      )}
      <label className="mb-4 flex items-center gap-2 text-sm text-navy/80">
        <input type="checkbox" checked={forceAudit} onChange={(e) => setForceAudit(e.target.checked)} className="h-4 w-4" />
        Bỏ qua lịch mỗi tuần của kiểm tra ngẫu nhiên
      </label>
      <Button icon={advanceDays ? FastForward : Timer} loading={run.isPending} onClick={onRun} className="w-full">
        {advanceDays ? `Chạy chu kỳ (+${advanceDays} ngày)` : "Chạy chu kỳ ngay"}
      </Button>
      {result && (
        <KeyValueList
          className="mt-4"
          items={[
            { label: "Đơn chuyển sang hết hạn", value: formatNumber(result.ordersExpired) },
            { label: "Khoản doanh thu được mở", value: formatNumber(result.earningsReleased) },
            { label: "Truyện vào kiểm tra ngẫu nhiên", value: formatNumber(result.auditsCreated) },
            {
              label: "Lúc chạy",
              value: stamp(result.ranAt),
              hint: result.advanceDays ? `Giả lập: ${stamp(result.simulatedNow)} (+${result.advanceDays} ngày)` : undefined,
            },
          ]}
        />
      )}
    </Card>
  );
}

export default SchedulerCard;
