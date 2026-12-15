# Event Manager

Web quản lý sự kiện và lịch trình — bài tập nhóm SDN302.
Express + MongoDB (mongoose) · React + React-Bootstrap · JWT.

Quy tắc nghiệp vụ (nguồn chính): [docs/quy-tac-nghiep-vu.md](docs/quy-tac-nghiep-vu.md)
Phân công: [docs/phan-cong-nghiep-vu.md](docs/phan-cong-nghiep-vu.md)
Hướng dẫn cho agent: [AGENTS.md](AGENTS.md)

## Chạy dự án

Cần Node 20+ và một MongoDB (cài máy hoặc Atlas).

```bash
# Backend
cd backend
npm install
cp .env.example .env     # sửa MONGO_URI, JWT_SECRET
npm run seed             # tạo admin theo ADMIN_EMAIL / ADMIN_PASSWORD
npm start                # http://localhost:5000

# Frontend (terminal khác)
cd frontend
npm install
npm start                # http://localhost:3000, gọi thẳng API ở :5000
```

## Dữ liệu mẫu

`backend/db/` chứa dữ liệu mẫu cho 3 collection (`users.json`, `events.json`, `registrations.json`, định dạng MongoDB Extended JSON). Có 9 tài khoản, 12 sự kiện, 18 lượt đăng ký. Từ 14/12 tới 18/12/2026 luôn có đủ các trạng thái: đã kết thúc, đang diễn ra, đang mở, hết chỗ, đã đóng đăng ký, chưa mở đăng ký. Ngày 18/12 có 3 sự kiện chồng giờ (14:00–17:00) để xem lịch chia cột. Sáng 16/12 có các sự kiện đang diễn ra để demo vé và soát vé (xem *Kịch bản demo sáng 16/12*). 10 sự kiện có ảnh bìa thật ở `backend/uploads/sample-*.jpg` (ảnh Wikimedia Commons, nguồn và giấy phép ở [backend/db/cover-credits.md](backend/db/cover-credits.md)); xoá hay đổi ảnh của sự kiện mẫu không xoá các file này. 2 sự kiện ngày 18/12 (CLB Nhiếp ảnh, Tình nguyện) để trống ảnh để thấy nền màu danh mục kèm ô ngày.

Nhập bằng **MongoDB Compass**: tạo DB `event_manager` → collection `users` → *Add Data → Import JSON* → chọn `users.json`; làm tương tự với `events` và `registrations`. Sau đó tạo 2 index unique cho `registrations`: `{ event: 1, user: 1 }` và `{ event: 1, seat: 1 }` (BR-36; backend cũng tự tạo khi khởi động).
Hoặc dòng lệnh (cần MongoDB Database Tools):

```bash
cd backend/db
mongoimport --uri "mongodb://127.0.0.1:27017/event_manager" --collection users  --jsonArray --drop --file users.json
mongoimport --uri "mongodb://127.0.0.1:27017/event_manager" --collection events --jsonArray --drop --file events.json
mongoimport --uri "mongodb://127.0.0.1:27017/event_manager" --collection registrations --jsonArray --drop --file registrations.json
mongosh "mongodb://127.0.0.1:27017/event_manager" --eval 'db.registrations.createIndex({ event: 1, user: 1 }, { unique: true }); db.registrations.createIndex({ event: 1, seat: 1 }, { unique: true, partialFilterExpression: { seat: { $exists: true } } })'
```

| Tài khoản | Mật khẩu | Tình huống để demo |
|---|---|---|
| admin@example.com | admin123 | admin, tạo 2 sự kiện (1 đang mở, 1 chưa mở đăng ký) |
| user01@example.com | 123456 | tạo 3 sự kiện (1 đã kết thúc, 1 đang mở, 1 hết chỗ); đã đăng ký 2 sự kiện |
| user02@example.com | 123456 | tạo 2 sự kiện: 1 đã đóng đăng ký (để thử gia hạn mở lại), 1 đang mở trùng giờ ngày 18/12; đã đăng ký 3 sự kiện |
| user03@example.com | 123456 | tạo 1 sự kiện đang mở trùng giờ ngày 18/12; đã đăng ký 5 sự kiện (có 1 sự kiện online Zoom) |
| user04@example.com | 123456 | **bị khoá 35 ngày** → admin xoá được; có 1 sự kiện và 1 lượt đăng ký để thấy dọn dữ liệu |
| user05@example.com | 123456 | **bị khoá 5 ngày** → nút Xoá hiện "còn 25 ngày" |
| user06@example.com | 123456 | đã vào cửa Hội nghị NCKH lúc 07:40 16/12 (vé đã dùng); đăng ký Webinar online |
| user07@example.com | 123456 | có vé Hội nghị NCKH và Workshop Git, chưa vào cửa |
| user08@example.com | 123456 | chưa đăng ký gì: dùng để đăng ký mới, hoặc để User 01 thêm vào ban tổ chức |

Ngày khoá tính theo mốc 14/12/2026; dùng sau ngày đó thì số ngày sẽ khác. Dùng dữ liệu mẫu thì không cần `npm run seed`.

### Kịch bản demo sáng 16/12/2026

Vé (mã QR + mã vé) hiện và soát được từ 1 tiếng trước giờ bắt đầu tới giờ kết thúc (BR-53, BR-54).

| Sự kiện | Giờ 16/12 | Demo |
|---|---|---|
| Hội nghị sinh viên NCKH 2026 (User 01 tạo, User 02 trong ban tổ chức) | 07:30–12:30, trực tiếp | User 03 mở *Đã đăng ký → Hiện vé vào cửa*; User 02 mở link trong QR (hoặc *Lịch của tôi → Soát vé*, nhập mã) → *Xác nhận vào cửa*; quét lại → "Vé đã dùng". Vé User 06 đã vào sẵn lúc 07:40. User 01 xem *Người tham gia* (cột Vào cửa, khối Ban tổ chức, thêm User 08). |
| Webinar Định hướng nghề nghiệp CNTT (User 02 tạo) | 07:30–12:00, online | User 03 / User 06 thấy link, Meeting ID, mật khẩu vì đang diễn ra (BR-49); người chưa đăng ký chỉ thấy nền tảng. |
| Hội thảo AI trong giáo dục | 09:00–11:00, trực tiếp | Vé User 03 hiện từ 08:00. |
| Workshop Git cơ bản (User 01 tạo) | 11:00–12:30, trực tiếp | Trước 10:00 hộp thoại vé báo "Vé chưa hiện", sau 10:00 hiện QR. |

Admin (`admin@example.com`) không soát vé và không thêm ban tổ chức; xoá được User 04 (khoá đủ 30 ngày).

## Xác thực

Xác thực (BR-08): access JWT có hạn 15 phút, refresh token có hạn tối đa 7 ngày và được trình duyệt lưu trong cookie HttpOnly. Đặt `FRONTEND_ORIGIN` trong backend nếu frontend không chạy tại `http://localhost:3000`. Các request frontend dùng `src/api.js` để tự refresh và thử lại một lần khi access token hết hạn.

Test Login bằng Thunder Client: `POST http://localhost:5000/api/auth/login`, JSON `{ "email": "user01@example.com", "password": "123456" }`. Sau đó gọi `POST /api/auth/refresh` hoặc `POST /api/auth/logout` trên cùng host với cookie jar đang bật; refresh token không gửi trong JSON. `GET /api/auth/me` dùng header `Authorization: Bearer <token>`.

## Frontend TV1

Các trang đăng nhập, đăng ký tài khoản, hồ sơ, quản lý tài khoản (`/admin/users`), đang mở đăng ký (`/open`) và chi tiết sự kiện (`/events/:id`) đã gọi API thật. Cần chạy cả backend và frontend; có thể đặt `REACT_APP_API_URL` nếu backend không ở `http://localhost:5000/api`.

Trang công khai lấy danh mục/màu từ backend, gửi bộ lọc tên/danh mục/hình thức và hiển thị thông tin online đúng dữ liệu server đã lọc (BR-16, BR-17, BR-39, BR-49). Token đã hết hạn được refresh trước request `optionalAuth` để giữ đúng người xem. Trang chi tiết tải lại khi đến mốc thời gian tiếp theo hoặc quay lại cửa sổ. Đăng ký lần đầu bằng id thật dẫn sang form TV3 và gọi API thật; các trang TV2/TV3 chưa chuyển đổi vẫn có thể dùng mock.

## Test

```bash
cd backend && npm test             # dùng MongoDB tạm trong bộ nhớ, lần đầu tải ~880MB (lưu cache, chỉ tải 1 lần)
cd frontend && npm test
```

Nếu bản MongoDB mà `mongodb-memory-server` tải về không khởi động được trên Windows nhưng máy đã có MongoDB 8.2, có thể dùng binary cài sẵn cho DB tạm. Chạy tại thư mục `backend` trong PowerShell (đổi đường dẫn nếu cần):

```powershell
$env:MONGOMS_SYSTEM_BINARY = 'C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe'
$env:MONGOMS_SYSTEM_BINARY_VERSION_CHECK = 'false'
npm test -- --test-concurrency=1
```

Hai biến chỉ có hiệu lực trong terminal hiện tại. Bộ test tạo DB và port tạm riêng, không dùng DB `event_manager` đang chạy. Chạy test frontend không tương tác bằng `npm test -- --watchAll=false --runInBand`.

Test tích hợp frontend TV1 nằm ở `frontend/src/__tests__/tv1Api.test.js`: quyền admin, khoá/mở khoá/xoá và xác nhận, bộ lọc và response trả muộn, lỗi/rỗng, danh mục/ảnh từ backend, chuyển sang đăng ký bằng id thật, huỷ đăng ký và cập nhật chi tiết theo người xem/thời gian. Test dùng HTTP client giả; `src/api.test.js` kiểm tra interceptor axios và refresh bằng adapter giả.
