# Mini Ticketbox — Concert Ticket Booking System

Nguyễn Duy Tân

Hệ thống bán vé concert giới hạn 500 vé, chịu được ~5.000 user truy cập/đặt vé đồng thời mà không bị over-sell.

**Tech stack:** Node.js (Express) + MongoDB + Redis · ReactJS (Vite) · Socket.io · JavaScript thuần

---

## Hướng dẫn chạy ở local

### Yêu cầu

- [Node.js](https://nodejs.org) >= 16
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (dùng để chạy MongoDB + Redis, **không cần cài thủ công**)
- Các cổng còn trống: `27018` (MongoDB), `6379` (Redis), `4000` (backend), `5173` (frontend)

> **Lưu ý cổng MongoDB:** Docker map ra cổng `27018` thay vì `27017` để tránh xung đột nếu máy đã cài MongoDB native.

### Bước 1 — Clone và cài dependencies

```bash
git clone <repo-url>
cd ticket-system
npm install          # cài cả backend + frontend cùng lúc (npm workspaces)
```

### Bước 2 — Khởi động MongoDB + Redis bằng Docker

```bash
docker compose up -d
```

Lệnh này kéo image và khởi động 2 container: `ticketbox-mongo` (MongoDB 7) và `ticketbox-redis` (Redis 7, bật keyspace notifications).

### Bước 3 — Cấu hình môi trường

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Các file `.env.example` đã có giá trị mặc định hợp lý, không cần chỉnh gì thêm để chạy local.

### Bước 4 — Seed dữ liệu

```bash
npm run seed
```

Tạo 500 vé (100 VIP × 1.500.000đ + 400 Standard × 500.000đ) và tài khoản admin mặc định.

### Bước 5 — Chạy dev server

```bash
npm run dev
```

Khởi động song song backend (`:4000`) và frontend (`:5173`).

| Trang | URL |
|---|---|
| Trang đặt vé | http://localhost:5173 |
| Trang admin | http://localhost:5173/admin/login |

Tài khoản admin mặc định: `admin` / `admin123` (cấu hình trong `backend/.env`).

### Chạy test

```bash
npm test              # 19 unit test (Jest) — concurrency, payment, model, auth
npm run test:load     # load test: 5.000 request đồng thời tranh 50 vé, in PASS/FAIL
```

---

## Ý đồ kiến trúc & các giải pháp kỹ thuật

### Bài toán 1 — Chống Over-selling (Concurrency)

**Vấn đề:** 5.000 user cùng bấm "Giữ vé" trong 1 mili-giây. Nếu chỉ dùng Mongo `findOneAndUpdate`, toàn bộ request sẽ đua nhau trực tiếp vào database, dễ dẫn đến race condition hoặc sập DB dưới tải.

**Giải pháp — Redis làm fast-path gatekeeper:**

Mỗi loại vé có một **Redis Set** (`ticketType:{id}:pool`) chứa id tất cả vé còn trống. Khi user giữ vé, một **Lua script atomic** thực hiện 2 thao tác trong 1 round-trip:

```
SPOP ticketType:{id}:pool          → lấy ngẫu nhiên 1 vé ra khỏi pool
SET ticket:hold:{ticketId} ... PX 300000  → đặt TTL 5 phút
```

Vì Redis xử lý lệnh đơn luồng, đúng N request (N = số vé còn) nhận được vé; 4.950 request còn lại bị từ chối **ngay tại Redis, không chạm Mongo** → DB không bị quá tải.

Sau đó Mongo thực hiện `findOneAndUpdate({status:'available'})` — đây là **lớp an toàn thứ hai**: nếu Redis và Mongo lệch trạng thái (ví dụ sau restart Redis), Mongo luôn là trọng tài và Redis sẽ bị rollback.

**Tại sao dùng SPOP Set thay vì lock trên 1 document?**
Nếu lock "vé đầu tiên available", 5.000 request đều cạnh tranh vào đúng 1 document — thundering herd. `SPOP` phân tán đều: mỗi request nhận 1 vé ngẫu nhiên khác nhau, không ai đụng hàng.

**Tự động nhả vé sau 5 phút — defense-in-depth 2 cơ chế:**
- Redis keyspace notification (`__keyevent@0__:expired`) → nhả gần như tức thời
- Cron job quét Mongo (`holdExpiresAt < now`) mỗi 10s → an toàn dự phòng nếu event Redis bị lỡ

**Bằng chứng thực nghiệm:** [`backend/tests/load/run-load-test.js`](backend/tests/load/run-load-test.js) — 5.000 HTTP request đồng thời vào pool 50 vé → đúng 50 thành công, 4.950 bị 409, 0 over-sell.

---

### Bài toán 2 — UX dưới tải cao (Frontend)

**Chặn spam click** — [`LoadingButton`](frontend/src/components/LoadingButton.jsx):
Button tự disable ngay khi click và hiện spinner. Ngoài ra có `useRef` guard (`inFlightRef`) chặn double-fire xảy ra *trước khi React kịp re-render* trạng thái disabled — bắt được trường hợp click cực nhanh mà `useState` chưa flush.

**Countdown đồng bộ với server** — [`useCountdown`](frontend/src/hooks/useCountdown.js):
Tính ngược từ timestamp tuyệt đối `holdExpiresAt` (nhận từ server) thay vì đếm tích lũy từng giây. Kết hợp với `serverTimeOffset` đo qua Socket.io để bù lệch đồng hồ client/server. Kết quả: đồng hồ không bị trôi khi tab bị throttle hay đồng hồ máy lệch.

**Mạng lag / server chậm:** Axios timeout 10s kèm thông báo thân thiện; banner realtime ở header hiển thị khi mất kết nối Socket.io.

**Sự thật cuối cùng luôn ở server:** Dù đồng hồ client hiển thị còn thời gian, API thanh toán luôn validate lại `holdExpiresAt` server-side — trả `410 Gone` nếu hold đã hết hạn thực sự.

---

### Bài toán 3 — Clean Code

**Layer pattern:** `routes → controllers → services → models` — mỗi lớp có trách nhiệm rõ ràng, không lẫn lộn business logic vào controller hay route.

**Global error handling tập trung** — [`middlewares/errorHandler.js`](backend/src/middlewares/errorHandler.js):
Một middleware duy nhất xử lý `ApiError`, `Mongoose.ValidationError`, `CastError`, duplicate key (11000) và 500 fallback. Mọi response lỗi có format thống nhất `{ success, message, details }`. Stack trace chỉ trả về ở môi trường `development`.

**Validation tại cửa ngõ API:** Joi schemas qua [`middlewares/validate.js`](backend/src/middlewares/validate.js) — fail-fast trước khi request đến controller.

**Unit test chạy trên hạ tầng thật (không mock):** 19 test Jest kết nối Mongo/Redis thật trên namespace test riêng biệt (`ticketbox_test`, Redis DB 15). Lý do không dùng mock: logic cốt lõi cần đảm bảo đúng tính atomic *thực sự* của `findOneAndUpdate` Mongo và `SPOP` Redis, không phải hành vi giả lập.

---

## Cấu trúc thư mục

```
ticket-system/
├── docker-compose.yml          # MongoDB 7 (27018) + Redis 7 (6379, keyspace Ex)
├── package.json                # npm workspaces root
├── backend/
│   ├── src/
│   │   ├── server.js           # entrypoint: kết nối DB/Redis, init socket, start jobs
│   │   ├── app.js              # Express app, middleware pipeline, mount routes
│   │   ├── config/             # env, db, redis, socket
│   │   ├── models/             # Ticket, TicketType, Booking, AdminUser
│   │   ├── routes/             # ticket / booking / payment / admin
│   │   ├── controllers/        # request-response, gọi xuống service
│   │   ├── services/           # business logic — hold.service.js là core
│   │   ├── jobs/               # releaseExpiredHolds.job.js (cron sweeper)
│   │   ├── sockets/            # ticket.socket.js, redisExpiry.listener.js
│   │   ├── middlewares/        # errorHandler, validate, auth, asyncHandler
│   │   ├── validations/        # Joi schemas
│   │   ├── utils/              # ApiError, ApiResponse, logger, constants
│   │   └── scripts/seed.js     # tạo 500 vé + admin user
│   └── tests/
│       ├── unit/               # 19 test: hold / payment / sweeper / model / auth
│       └── load/               # 5.000 concurrent HTTP requests
└── frontend/
    └── src/
        ├── pages/              # HomePage, BookingPage, AdminLoginPage, AdminDashboardPage
        ├── components/         # TicketCard, LoadingButton, CountdownTimer, BookingForm
        ├── hooks/              # useTickets (realtime), useCountdown (server-synced)
        ├── context/            # SocketContext (socket + serverTimeOffset), AuthContext
        ├── services/           # api.js (axios), ticket/booking/admin wrappers
        └── utils/time.js       # correctedNow() — bù lệch đồng hồ client/server
```

---

## API

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| GET | `/api/health` | — | Health check |
| GET | `/api/tickets/summary` | — | Danh sách loại vé + số lượng còn lại |
| POST | `/api/bookings/hold` | — | Giữ 1 vé 5 phút — `{ ticketTypeId }` |
| POST | `/api/payments/confirm` | — | Thanh toán giả lập — `{ bookingId, buyerName, buyerEmail, buyerPhone }` |
| POST | `/api/admin/login` | — | Đăng nhập admin, trả JWT |
| GET | `/api/admin/stats` | JWT | Số vé đã bán + doanh thu |
| GET | `/api/admin/held-tickets` | JWT | Danh sách vé đang bị giữ tạm |

**Socket.io events (server → client):** `ticket:counts`, `ticket:held`, `ticket:released`, `ticket:sold` (public) · `admin:heldList` (chỉ socket đã xác thực JWT admin).
