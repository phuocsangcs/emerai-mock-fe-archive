# EmerAI frontend

React + TypeScript (Vite), MUI, React Router, TanStack Query. Giao diện dựng theo bộ mockup Figma
*EmerAI – UI Mockups* (56 màn, 6 không gian làm việc). Icon dùng Material Symbols Outlined, cùng
tên với icon trong Figma.

## Chạy

Cần **Node.js 20.19+ hoặc 22.12+** (yêu cầu của Vite 8) và **pnpm 10**. Chưa có pnpm thì chạy
`corepack enable` (đi kèm Node) hoặc `npm install -g pnpm@10`. Mọi lệnh dưới đây chạy trong thư mục
`code/frontend`.

```powershell
cd code/frontend
pnpm install
pnpm dev        # http://localhost:5173; /api và /ws được proxy sang backend :8080
pnpm build      # kiểm tra kiểu + build production
pnpm lint       # oxlint
pnpm format     # prettier
```

Mặc định frontend chạy với **mock backend trong trình duyệt**, không cần Spring Boot. Đặt
`VITE_USE_MOCK=false` (vd. `VITE_USE_MOCK=false pnpm dev`, hoặc trong `.env.local`) để dùng backend thật
qua lớp nối `shared/api/real` (xem mục [Chạy với backend thật](#chạy-với-backend-thật)).

### Tài khoản demo (mock)

Trang đăng nhập liệt kê sẵn tài khoản demo, bấm để điền. Mật khẩu chung `Emerai@2026`.

| Vai trò | Tên đăng nhập | Ghi chú |
|---|---|---|
| Điều phối viên | `dieuphoi.ha` | |
| Bác sĩ · Điều dưỡng · Lái xe | `bs.tranminh` · `dd.lehoa` · `lx.phamtai` | Kíp A, xe U-A, Trạm Q.10 |
| Nhân viên bệnh viện | `bv.ngocanh` | BV Đa khoa Sao Mai |
| Nhân viên trạm | `tram10.tung` | Trạm Q.10 |
| Quản trị viên CNTT | `admin.nam` | |

Sai mật khẩu 5 lần thì tài khoản bị khoá (mở khoá ở trang Tài khoản của quản trị viên). Phiên tự
kết thúc sau 15 phút không thao tác.

### Chạy thử một ca cấp cứu đầu–cuối

Mở mỗi vai trò ở **một tab riêng** của cùng trình duyệt. Các tab dùng chung dữ liệu mock
(localStorage), còn phiên đăng nhập tách theo tab (sessionStorage), như nhiều máy cùng nối một backend.

1. **Điều phối viên** (`/dispatch`): chọn #C-1042 → Tạo lệnh điều động → chọn U-A. Hoặc vào
   *Tiếp nhận* để nhận một cuộc gọi mới: AI giả lập chép lời thoại. Các ô có cấu trúc (thở, còn tỉnh,
   chảy máu nặng, lý do gọi, số bệnh nhân…) nhận thẳng giá trị AI, điều phối viên sửa nếu cần; các ô
   văn bản dài (địa chỉ, nguy hiểm, lời người gọi, triệu chứng) hiện chữ tím kèm nút chấp nhận / sửa /
   bỏ qua. Có địa chỉ và ba câu hỏi nền thì mức ưu tiên được chọn sẵn theo đề xuất (Nguy kịch, Khẩn
   cấp, Cần xe không khẩn, Tư vấn). Bấm *Lưu và tạo ca*: ca được tạo nhưng cuộc gọi, ghi âm và AI
   vẫn chạy, mọi thay đổi sau đó tự lưu vào ca, và bảng bên phải cho điều xe ngay. Mức Tư vấn không
   xuất xe, chỉ ghi hướng dẫn rồi đóng ca.
2. **Kíp xe U-A** (`bs.tranminh`, `dd.lehoa`, `lx.phamtai`, mỗi người một tab): màn đỏ *Lệnh điều
   động mới* tự mở trên cả ba máy. **Mỗi thành viên phải tự bấm Xác nhận**; ô tên chuyển xanh khi người
   đó đã xác nhận, vàng khi còn chờ. Đủ cả ba thì lệnh mới bắt đầu và cả ba máy tự mở *Nhiệm vụ*.
   Tài xế báo đã đến hiện trường → bác sĩ bấm *Chọn bệnh nhân cho xe* (màn chọn bệnh nhân) → Chọn
   bệnh viện (gợi ý có điểm, năng lực đạt/thiếu, mức tải) → Gửi thông báo. Tài xế có màn *Dẫn đường*;
   điều dưỡng ghi sinh hiệu (*Xem lịch sử* để xem mọi lần ghi) và nhật ký xử trí. Bác sĩ và điều dưỡng
   có *Xem chi tiết ca* với đầy đủ thông tin như điều phối viên.
3. **Bệnh viện** (`bv.ngocanh`): thông báo tiếp nhận hiện ở *Thông báo*, mở là ghi “đã xem”, xem đủ
   thông tin ca, sinh hiệu (kèm lịch sử), xử trí của kíp, hỏi đáp với kíp xe. Mục *Chờ ký nhận* có sẵn
   một bàn giao mẫu (#C-1034) để thử *Ký nhận bệnh nhân* hoặc *Không đồng ý*. Cập nhật tình trạng quá
   tải và số giường ở *Tình trạng*.
4. Xe tới bệnh viện → bác sĩ *Xác nhận kết quả nhiệm vụ* và lập biên bản bàn giao (tình trạng, tóm
   tắt điền sẵn từ hồ sơ) → bệnh viện ký nhận → xe tự về trạm.
5. **Trạm** (`tram10.tung`): *Điều hành* → Kiểm tra & sẵn sàng cho U-A. Thử *Báo bất khả kháng*
   từ máy kíp xe để thấy yêu cầu thay xe ở trạm.
6. **Điều phối viên**: Chi tiết sự cố → Đóng sự cố (hệ thống kiểm tra điều kiện đóng).

Các đơn vị khác (không phải U-A) là **kíp giả lập**: tự nhận lệnh, tự chạy, tự chọn bệnh viện và bàn
giao, nên bảng điều phối luôn có hoạt động. Bệnh viện khác BV Sao Mai tự mở thông báo. Xe di chuyển
nhanh hơn thực tế 8 lần (đổi bằng `localStorage.emerai.simSpeed`); ETA hiển thị vẫn theo phút thật.
Xoá `localStorage.emerai.mockdb` để làm lại dữ liệu từ đầu.

## Cấu trúc

```
frontend/
├── index.html
├── vite.config.ts           alias @/ → src/, proxy /api và /ws sang backend :8080
└── src/
    ├── app/                 khởi động và ghép feature; nơi duy nhất import nhiều feature
    │   ├── main.tsx         ThemeProvider, React Query, Toast, AuthProvider, RouterProvider
    │   ├── theme.ts         theme MUI theo biến "EmerAI Theme" (M3): surface, container, priority,
    │   │                    status, ai, map
    │   ├── router.tsx       route theo sitemap, lazy load từng trang; handle.title hiện trên top bar
    │   ├── navigation.tsx   menu của từng vai trò (nhãn, đường dẫn, tên icon Material Symbols)
    │   └── Shell.tsx        chọn DesktopLayout / MobileLayout, tiêu đề và dòng phụ của người dùng
    │
    ├── shared/
    │   ├── api/
    │   │   ├── http.ts      client chung: gửi tới mock/ hoặc real/, lỗi → HttpError
    │   │   ├── hooks.ts     useApi (GET + polling `live`), useAction (ghi + toast + làm mới cache)
    │   │   ├── types.ts     model miền theo ERD (Account, Station, Ambulance, Crew, Unit, Incident,
    │   │   │                Patient, DispatchOrder, Hospital, ReceptionReport, ReceivingNotice…)
    │   │   ├── views.ts     dạng dữ liệu API trả về cho từng màn (DTO); backend Spring nên trả đúng dạng này
    │   │   ├── clock.ts     vào / ra ca
    │   │   ├── useLastSync.ts  "Trực tuyến · cập nhật N giây trước", useNow
    │   │   ├── real/        lớp nối với Spring Boot (/api/v1), dùng khi VITE_USE_MOCK=false
    │   │   │   ├── server.ts    route thật cho thao tác ghi; GET khác chạy handler đọc của mock trên snapshot
    │   │   │   ├── snapshot.ts  dựng `Db` (cùng model với mock) từ dữ liệu backend mà vai trò được đọc
    │   │   │   ├── client.ts    JWT trong sessionStorage, tự refresh khi 401, dịch mã lỗi backend
    │   │   │   ├── dto.ts       dạng dữ liệu backend và bảng đổi enum (vai trò, trạng thái lệnh, tải BV…)
    │   │   │   └── dispatch.ts, crew.ts, admin.ts   thao tác ghi theo vai trò
    │   │   └── mock/        backend giả lập chạy trong trình duyệt
    │   │       ├── server.ts    bảng route "METHOD /path" → handler
    │   │       ├── handlers/    auth, dispatch, crew, hospital, station, admin, notifications
    │   │       ├── seed.ts      dữ liệu mẫu (tên bệnh viện hư cấu), thời gian tính theo lúc khởi tạo
    │   │       ├── db.ts        lưu localStorage, phiên theo tab, ghi nhật ký kiểm tra
    │   │       ├── actions.ts   nghiệp vụ dùng chung: nhận lệnh, đến nơi, chọn bệnh viện, bàn giao
    │   │       ├── sim.ts       kíp giả lập, tự vào ca, bệnh viện giả lập
    │   │       ├── views.ts     dựng DTO, gợi ý đơn vị theo ETA, gợi ý bệnh viện theo năng lực/tải
    │   │       └── geo.ts       khoảng cách, ETA, tuyến theo lưới đường, tốc độ mô phỏng
    │   ├── layouts/         TopBar, DesktopLayout (thanh điều hướng trái), MobileLayout (thanh dưới),
    │   │                    MobileHeader, NotificationBell
    │   ├── ui/              component dùng chung (xem bảng dưới)
    │   └── lib/             format.ts (giờ, ago, che số điện thoại…), time.ts (lịch theo giờ Việt Nam),
    │                        labels.ts (nhãn + màu của mọi trạng thái)
    │
    └── features/
        ├── auth/            đăng nhập, quên mật khẩu, tài khoản (P-01, P-02, S-01); useAuth, roles
        ├── dispatch/        D-01 … D-07 kèm hộp thoại D-03b/c/d
        ├── schedule/        lịch trực S-02 (desktop) và C-03 (mobile)
        ├── crew/            C-01, C-02, CD-01…06, CN-01…05, CDR-01/02 (một trang dùng chung cho
        │                    bác sĩ/điều dưỡng/tài xế, hành động theo vai trò)
        ├── hospital/        H-01 … H-05
        ├── station/         ST-01 … ST-10
        └── admin/           AD-01 … AD-10, AD-04b
```

### Component dùng chung (`shared/ui`)

| Component | Dùng ở |
|---|---|
| `Icon` | mọi nơi; tên giống Figma (`ambulance`, `wand_stars`…) |
| `PriorityChip`, `StatusChip` (+ `tones.ts`) | nhãn ưu tiên P1–P4 và mọi trạng thái |
| `PageHeader`, `SectionCard`, `InfoGrid` / `InfoRows`, `StatCard`, `Notice` | khung trang desktop |
| `DataTable`, `SearchField`, `FilterChips` | các trang danh sách |
| `AppDialog` | hộp thoại M3 có icon (huỷ/đóng sự cố, lệnh điều động, đặt lại mật khẩu…) |
| `Timeline` | tiến trình sự cố |
| `MapView` | bản đồ D-01, D-03, D-07, ST-07, CDR-02, AD-08, AD-10, D-02 |
| `ShiftGrid` | lịch ca tuần ST-04, AD-06 |
| `HospitalChips`, `UserAvatar`, `toast` | |

`MapView` chiếu lat/lng lên bản đồ nền của Figma (hộp toạ độ cố định quanh trung tâm TP.HCM), có
zoom, kéo, marker theo trạng thái và tuyến đường. Sau này thay bằng bản đồ thật (PMTiles/MapLibre)
mà không đổi chỗ gọi.

## Quy ước

- Component chỉ một feature dùng thì để trong feature đó; khi feature thứ hai cần thì chuyển lên `shared/`.
- Feature không import lẫn nhau. Phụ thuộc đi một chiều: `app` → `features` → `shared`.
  **Ngoại lệ duy nhất:** `features/auth` (`useAuth`, `roles`), vì mọi workspace cần người dùng hiện tại.
- Import bằng alias `@/`, không dùng file `index.ts` gom export.
- Gọi API qua `useApi` / `useAction` trong `features/<x>/api.ts`; không gọi `fetch` trực tiếp trong trang.
- Màn hình sống (bản đồ, hàng đợi, nhiệm vụ) dùng `live` để polling; khi có STOMP thì thay bằng đẩy realtime.
- MUI 9: style của `Typography` viết trong `sx`, không dùng prop `fontWeight`, `mt`.
- Ngày giờ hiển thị và tính ca theo giờ Việt Nam (`shared/lib/time.ts`), không phụ thuộc múi giờ máy.

## Chạy với backend thật

Màn hình gọi cùng đường dẫn ở cả hai chế độ. Khi `VITE_USE_MOCK=false`, `shared/api/real` đổi các
đường dẫn đó sang API của `code/backend` (`/api/v1`, Vite proxy tới `localhost:8080`):

- **Đọc:** `snapshot.ts` tải những gì vai trò được đọc (ca, lệnh, hồ sơ bệnh nhân, thông báo tiếp nhận,
  bàn giao, xe, bệnh viện…) và dựng lại model `Db` của mock. Handler đọc của mock chạy trên bản đó, nên
  hai chế độ hiển thị như nhau. Snapshot làm mới sau 1,5 giây hoặc ngay sau mỗi thao tác ghi.
- **Ghi:** mỗi thao tác có handler riêng trong `real/`, gọi đúng chuỗi API backend (ví dụ "Lưu và tạo ca"
  = cập nhật người gọi → tạo ca từ cuộc gọi → sửa thông tin → phân loại → sẵn sàng điều xe).
- **Mã định danh:** ca dùng mã ca (`EC-…`), bệnh nhân dùng `<mã ca>~<P1>`, còn lại dùng UUID của backend.

Chạy thử:

```bash
cd code/infra && docker compose up -d                          # PostgreSQL + PostGIS + pgRouting
cd ../backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=dev   # dữ liệu demo, mật khẩu Demo@2026
cd ../frontend && VITE_USE_MOCK=false pnpm dev
```

Backend kiểm tra luật thời gian thực: điều phối viên phải **vào ca** (màn Lịch trực) trước khi nhận cuộc
gọi, và chỉ điều được kíp `AVAILABLE` trong ca đang diễn ra. Ca demo nằm trong ngày 01/12/2026; ngày
khác thì tạo ca trước (xem README backend). Vị trí sự cố cần toạ độ: chọn trên bản đồ nhỏ ở màn Tiếp nhận
khi AI chưa nhận ra địa chỉ.

Những phần màn hình có mà database v1.3 chưa có (lớp nối báo "chưa có ở backend" hoặc lưu tạm):

| Chức năng | Hiện tại ở chế độ backend thật |
|---|---|
| Triệu chứng của ca | lưu vào `reported_reason` (chưa có cột riêng) |
| Từng thành viên kíp xác nhận nhận lệnh | người đầu tiên xác nhận là cả xe xuất phát (chỉ có `acknowledged_at`) |
| "Ghi chú khác" và người nhận trong biên bản bàn giao | ghép vào `handover.summary`, tách lại khi đọc |
| Bệnh viện "không đồng ý bàn giao" | chưa có (cần trạng thái DISPUTED có lý do) |
| Hạng mục cơ sở riêng của bệnh viện, kíp cố định, xếp lịch ca 8 giờ | chưa có (backend dùng danh mục chung và kíp theo từng ca) |
| Lời thoại cuộc gọi và gợi ý AI trực tiếp | chưa có (cần `code/ai-service`); gợi ý đã lưu vẫn hiện |
| Tên thành viên kíp trên màn kíp | kíp chỉ thấy vai trò của đồng đội (API nhiệm vụ chỉ trả mã người) |

## Deploy bản mock lên Vercel

Nhánh `frontend-mock` giữ bản frontend chạy hoàn toàn bằng mock trong trình duyệt, không cần backend. Dữ liệu demo được tạo lúc mở trang lần đầu và lưu trong `localStorage` của từng trình duyệt, nên mỗi người xem có một bộ dữ liệu riêng.

1. Tạo project Vercel từ repo, chọn nhánh `frontend-mock` làm Production Branch.
2. Root Directory: `code/frontend`. Các lệnh build đã khai báo trong `vercel.json`.
3. Không đặt `VITE_USE_MOCK` (mặc định là mock).

`vercel.json` chuyển mọi đường dẫn về `index.html` để tải lại trang ở một route con (ví dụ `/dispatch/cases/...`) không bị 404.
