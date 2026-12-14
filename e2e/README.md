# E2E (Playwright) — chạy local, không nằm trong CI

Kiểm thử hệ thống trên **BE thật** (api + worker + Postgres + Redis + ai/ chạy mock), Web chạy bản build (`vite build` + `vite preview`).
Mỗi kịch bản gắn với một dòng trong Test Report (tên test bắt đầu bằng mã `TC-...`).

## Chuẩn bị (một lần)

```bash
npm install
npx playwright install chromium

# Postgres + Redis riêng cho test (không dùng DB dev)
docker run -d --name ci-pg -e POSTGRES_PASSWORD=postgres -p 55432:5432 postgres:16
docker run -d --name ci-redis -p 56379:6379 redis:7
docker exec ci-pg psql -U postgres -c "CREATE DATABASE storyweaver_e2e"

# ai/ ở chế độ mock (image build từ repo BE: docker compose build ai)
docker run -d --name sw-e2e-ai -p 8010:8000 -e INTERNAL_TOKEN=e2e-internal-token \
  -e LLM_PROVIDER=mock -e TTS_PROVIDER=mock -e IMAGE_PROFILE_PORTRAIT=mock -e IMAGE_PROFILE_SCENE=mock \
  storyweaver-ai:latest
```

Repo BE phải nằm cạnh repo Web (`../StoryWeaverBE/BE/api`, đã `npm install` + `npm run db:generate`),
hoặc đặt `E2E_BE_API_DIR`. Cổng / URL khác xem `e2e/stack/config.mjs` (đổi bằng biến `E2E_*`).

## Chạy

```bash
npm run test:e2e                 # dựng lại DB storyweaver_e2e, bật stack, chạy toàn bộ (~12 phút)
npx playwright show-report e2e/results/html
```

`global-setup` **xoá sạch** DB E2E rồi migrate + seed + demo bé Bin (chỉ chạy khi tên DB có chữ `e2e`).

Viết / sửa một spec: bật stack một lần rồi chạy lại spec, không reset DB:

```bash
npm run e2e:stack                                                                   # cửa sổ 1
E2E_REUSE=1 E2E_SKIP_RESET=1 npx playwright test e2e/specs/f05-keywords.spec.js     # cửa sổ 2
```

## Giả lập bên ngoài

| Thành phần | Cách giả lập |
|---|---|
| payOS | `stack/fake-payos.mjs`: BE gọi qua `PAYOS_BASE_URL`; trang checkout có nút "Thanh toán" / "Hủy thanh toán"; thanh toán gửi webhook **có chữ ký thật** (HMAC checksum key) rồi về `returnUrl` |
| AI (chữ, tranh, giọng đọc) | ai/ provider `mock`. `stack/ai-proxy.mjs` đứng giữa worker và ai/, test bật nhánh lỗi bằng cờ `__force` (mock-only của ai/) — không sửa code ai/ hay worker |
| Cloudinary | khoá giả: BE vẫn trả link có chữ ký (ảnh không tải được nhưng `<img>` có `src`) |
| Email | Brevo / SMTP để trống → BE in mail ra log |
| Thời gian | Cron chạy mỗi 6 giây (`BILLING_CYCLE_MINUTES=0.1`). Doanh thu giữ 3 ngày: gọi `releaseDueEarnings` của BE với `now` = 4 ngày sau. Chặn rút 24 giờ sau khi lưu tài khoản ngân hàng: lùi `seller_profiles.bank_updated_at` 25 giờ (chỉ DB E2E, không đụng sổ cái) |

## Cấu trúc

- `fixtures.js` — đăng nhập (UI / token), client API, điều khiển payOS giả / proxy AI
- `ui.js` — thao tác màn hình dùng lại: wizard tạo truyện, Hoàn tất, bé đọc truyện, nhập PIN
- `flows.js` — dựng điều kiện trước bằng API (phụ huynh có gói, truyện sẵn sàng, người bán, bài đã duyệt…)
- `specs/fNN-*.spec.js` — luồng chính (`TC-Fxx-01`) + luồng thay thế (`TC-Fxx-04`) của F-01 → F-14
- `specs/f03-ai-rewrite.spec.js` — nhờ AI sửa trang (gợi ý, từ chối, hết lượt và mua thêm)
- `specs/f10-f11-report-refund.spec.js` — báo cáo truyện, yêu cầu hoàn tiền + Admin duyệt / từ chối
- `specs/f15-f18-kid-mode.spec.js` — Kid Mode và báo cáo EQ **trên Web** (`/kid`)
- `specs/account.spec.js` — đăng ký, xác thực email, đăng nhập sai
- `specs/wf-workflows.spec.js` — kịch bản demo WF-01 → WF-03 (`TC-WFxx-E2E`)

Ứng dụng mobile (các ca F-15 → F-18, WF-04 chạy trên điện thoại) chưa có E2E.

BE chặn mua / bán / rút tiền khi email chưa xác thực: `Api.registerParent()` đánh dấu email đã xác thực
trong DB E2E; truyền `{ verified: false }` để kiểm nhánh chưa xác thực.
