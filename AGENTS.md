# AGENTS.md — hướng dẫn cho agent làm việc trong repo này

Event Manager là web quản lý sự kiện và lịch trình, bài tập nhóm môn **SDN302** (3 thành viên). Mục tiêu: đúng đề, chạy ổn, dễ demo khi chấm. Đây không phải sản phẩm thật, nên **không thêm tính năng ngoài phạm vi**.

## Đọc gì trước, nguồn nào đúng

Thứ tự ưu tiên khi các nguồn mâu thuẫn:

1. **[docs/quy-tac-nghiep-vu.md](docs/quy-tac-nghiep-vu.md)**: quy tắc nghiệp vụ hiện hành, đánh mã `BR-xx`. Mục J của file này liệt kê các tài liệu và code còn lệch. Khi code, test hay PR liên quan tới một quy tắc, ghi mã BR (ví dụ `// BR-22: chỉ gia hạn`).
2. **Thiết kế UI** trên canvas Claude: https://claude.ai/artifact/PTsK6kyXmHYZ3xSQTsH9Tr. Canvas đang ở chế độ riêng tư, chỉ chủ repo xem được nếu chưa chia sẻ.
3. [docs/phan-cong-nghiep-vu.md](docs/phan-cong-nghiep-vu.md): ai sở hữu file nào, quy ước Git.
4. [docs/superpowers/specs/](docs/superpowers/specs/) và [docs/superpowers/plans/](docs/superpowers/plans/): thiết kế và kế hoạch ban đầu. **Một phần đã lỗi thời.**

Không tự sửa nghiệp vụ. Nếu quy tắc thiếu hoặc mâu thuẫn, hỏi người dùng rồi cập nhật `docs/quy-tac-nghiep-vu.md` trong cùng thay đổi.

## Tech stack & cấu trúc

- **Backend** `backend/`: Express 5, mongoose, jsonwebtoken, bcryptjs, dotenv, cors; chạy bằng nodemon.
  - Cấu trúc MVC: `models/`, `controllers/`, `routes/`, `middleware/`.
  - `app.js` chỉ dựng app (để test); `index.js` kết nối DB rồi listen.
- **Frontend** `frontend/`: create-react-app (React 19), React-Bootstrap, react-router-dom, axios.
- **Test backend:** `node:test` + `fetch` có sẵn + `mongodb-memory-server`.
- **Dữ liệu mẫu:** `backend/db/users.json`, `events.json`, `registrations.json`, định dạng MongoDB Extended JSON. Dữ liệu đủ trạng thái trong khoảng 14–18/12/2026; sáng 16/12 có sự kiện đang diễn ra để demo vé và soát vé (README: *Kịch bản demo sáng 16/12*).

## Chạy dự án

```bash
cd backend && npm install && cp .env.example .env   # sửa MONGO_URI, JWT_SECRET
npm run seed     # tạo admin từ ADMIN_EMAIL / ADMIN_PASSWORD
npm start        # http://localhost:5000
npm test         # lần đầu tải bản MongoDB ~880MB vào cache

cd frontend && npm install && npm start   # http://localhost:3000
```

Cách nhập dữ liệu mẫu và danh sách tài khoản demo: xem [README.md](README.md).

## Quy ước code

- **Lỗi API:** `{ message }` tiếng Việt. Controller chỉ `res.status(x).json({ message })` hoặc để lỗi mongoose rơi xuống error handler trong `app.js` (đã xử lý `CastError` → 404, `ValidationError` → 400, trùng key → 409).
- **Express 5** tự bắt lỗi của handler `async`, **không bọc try/catch**.
- **Quyền và giới hạn** luôn kiểm tra ở backend; frontend chỉ ẩn hoặc tắt nút.
- **Password:** schema đặt `select: false`. Đăng nhập thì `.select('+password')`. Không bao giờ trả password ra API.
- **Sửa document:** dùng `doc.set(picked)` + `doc.save()`, chỉ lấy các trường cho phép, để validator chạy. Không dùng `findByIdAndUpdate` cho dữ liệu người dùng gửi lên.
- **Frontend gọi API:** dùng `frontend/src/api.js` (axios, `baseURL` mặc định `http://localhost:5000/api`, tự gắn token) và `errMsg(err)` để lấy câu báo lỗi.
- **Giao diện:**
  - Chữ hiển thị bằng tiếng Việt; dùng component React-Bootstrap.
  - Giao diện theo **[docs/DESIGN.md](docs/DESIGN.md)**: token, quy ước trình bày và văn bản. Hình mẫu là artboard *Thành phần & quy ước* trên canvas. Không đưa lại màu Tailwind mặc định, badge pill, hay Card cho từng sự kiện.
  - Danh mục và màu khai báo **một lần**, dùng chung cho backend và frontend.
- **Ảnh bìa:** chỉ qua `uploadCover`. File nằm ở `backend/uploads/` (đã gitignore, trừ ảnh của dữ liệu mẫu `sample-*.jpg` được commit và `removeUpload` không xoá), DB chỉ lưu đường dẫn `/uploads/<tên file>`. Đổi hoặc xoá thì gọi `removeUpload` cho ảnh cũ. Không lưu file vào DB, không dùng tên file người dùng gửi.
- **Ngày giờ** (BR-19 … BR-29): mọi so sánh thời gian làm ở backend theo giờ server; lưu UTC; hiển thị `vi-VN`. Với `<input type="datetime-local">`, chuyển bằng giờ địa phương, **không dùng `toISOString().slice(0,16)`** (sẽ lệch múi giờ).

## Làm việc nhóm & Git

- **Mỗi file có một chủ sở hữu**, ghi ở comment đầu file và trong `docs/phan-cong-nghiep-vu.md`. Chỉ sửa file thuộc phần việc đang làm; cần sửa file người khác hoặc file dùng chung (`app.js`, `routes/*`, `App.js`, `api.js`, model) thì nói rõ trong PR.
- **Nhánh:** `main` (bản ổn định), `development` (nhánh gộp code của nhóm), nhánh cá nhân `tv1/...`, `tv2/...`, `tv3/...`. **Cấm push hoặc merge thẳng vào `main`.** Chỉ push lên nhánh cá nhân; đưa code vào `development` bằng pull request có review. Chi tiết: `docs/phan-cong-nghiep-vu.md` mục 1.
- **Commit message** theo kiểu `feat(backend): …`, `fix: …`, `docs: …`, `chore(frontend): …`.
- **Không commit:** `.env`, `node_modules`, `build`.
- **Không cài thêm package** khi chưa báo nhóm, để tránh conflict `package-lock.json`.

## Bẫy đã gặp

- **Không thêm `"proxy"` vào `frontend/package.json`.** Với CRA 5, trên máy không có IP LAN private, dev server sẽ lỗi `options.allowedHosts[0] should be a non-empty string`. Dự án gọi API thẳng tới backend, backend bật `cors()`.
- **`dotenv` bản mới** in log khi nạp env; dùng `require('dotenv').config({ quiet: true })`.
- **`mongodb-memory-server`** tải bản MongoDB ~880MB ở lần test đầu tiên; các lần sau dùng cache.
- **Máy phát triển là Windows**, MongoDB chạy dạng service ở `127.0.0.1:27017`, DB tên `event_manager`. Máy không có `mongoimport`; nhập dữ liệu mẫu bằng MongoDB Compass hoặc `mongosh`.
- **Ô nhập có giá trị sẵn** trong React: dùng `defaultValue` (không quản lý state) hoặc `value` + `onChange`. Chỉ dùng `value` thì ô thành chỉ đọc.

## Trạng thái hiện tại

- Backend: đủ API của 3 phần (tài khoản, sự kiện, đăng ký); `npm test` có test cho từng phần. Không còn route trả `501`.
- Frontend: mọi trang gọi API thật (15/12/2026). Không còn dữ liệu giả hay tài khoản demo trong code: `src/mocks/` và `src/testing/` đã xoá. Test frontend: `tv1Api.test`, `api.test`, `AuthContext.test`, `dateUtils.test`, `EventCalendar.test`. Tài khoản của dữ liệu mẫu xem README.
- **Test e2e bằng Playwright:** Chrome hiện hộp cảnh báo "mật khẩu bị lộ" với mật khẩu mẫu `123456`, chặn mọi thao tác chuột/phím sau lần đăng nhập đầu. Khi chạy e2e, tạm đổi mật khẩu tài khoản mẫu trong DB máy mình sang mật khẩu mạnh rồi nạp lại dữ liệu mẫu sau khi xong.
- Thiết kế UI có thể vẫn vượt trước code ở vài trạng thái. Spec và plan trong `docs/superpowers/` đã lỗi thời (mục J); giao việc theo `docs/phan-cong-nghiep-vu.md`.
