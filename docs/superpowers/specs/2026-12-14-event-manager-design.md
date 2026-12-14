# Event Manager — Thiết kế

Ngày: 2026-12-14 · Bài tập môn SDN302

## 1. Mục đích

Web quản lý sự kiện và lịch trình cho bài tập SDN302. Người dùng tạo/sửa/xoá sự kiện, đăng ký tham gia sự kiện của người khác, xem lịch xếp theo thời gian. Admin quản lý tài khoản và mọi sự kiện. Mục tiêu là đúng đề, chạy ổn, dễ demo khi chấm — không phải sản phẩm thật.

## 2. Mục tiêu / Không làm / Không được thành

**Mục tiêu**
- CRUD sự kiện; user tối đa 3 sự kiện.
- Trang **Sự kiện** (lịch chung) và **Lịch của tôi**, đều xếp theo thời gian, nhóm theo ngày.
- Đăng ký / hủy đăng ký tham gia.
- Admin: xem danh sách tài khoản, khoá/mở khoá, xoá tài khoản đã khoá ≥ 30 ngày; sửa/xoá mọi sự kiện.
- Đăng nhập bằng JWT.

**Không làm** (ngoài đề): giới hạn số người tham gia, email/thông báo, upload ảnh, lịch dạng lưới tháng, phân trang, đổi role, quên mật khẩu, tự động xoá tài khoản.

**Không được thành**: giới hạn 3 sự kiện hay phân quyền chỉ chặn ở frontend (gọi thẳng API vẫn qua được); tài khoản bị khoá vẫn dùng được token cũ.

## 3. Ràng buộc

- Backend: Express 5 + **mongoose** (bỏ driver `mongodb` đang cài), nodemon (`npm start` đã có).
- Frontend: React 19 (create-react-app có sẵn) + React-Bootstrap.
- Thêm backend: `mongoose`, `jsonwebtoken`, `bcryptjs`, `dotenv`. Frontend: `react-router-dom`, `axios`.

## 4. Các cách đã cân nhắc

| | Cách | Đánh đổi |
|---|---|---|
| ✅ | **Mảng `participants` trong Event** | Đăng ký = `$addToSet`, hủy = `$pull`; "Lịch của tôi" một query; không lưu được ngày đăng ký/trạng thái. |
| | Collection `Registration` riêng | Lưu được metadata đăng ký; thêm model, query hai collection, dọn dữ liệu ở nhiều chỗ. |

**Đã chọn: mảng `participants`** — đề không cần metadata đăng ký.

Xoá tài khoản: đã cân nhắc admin tự bấm / hệ thống tự xoá theo lịch / cả hai. **Đã chọn: admin tự bấm**, nút chỉ bật khi đã khoá ≥ 30 ngày (dễ demo: sửa `lockedAt` trong DB). TTL index của MongoDB bị loại vì không xoá kèm sự kiện/đăng ký.

## 5. Mô hình dữ liệu

**User**
| Trường | Kiểu | Ghi chú |
|---|---|---|
| name | String, bắt buộc | |
| email | String, bắt buộc, unique, lowercase | dùng để đăng nhập |
| password | String, bắt buộc | hash bcrypt; không bao giờ trả về API |
| role | `'user' \| 'admin'`, mặc định `'user'` | |
| lockedAt | Date \| null, mặc định null | khác null = đang bị khoá |
| timestamps | | |

**Event**
| Trường | Kiểu | Ghi chú |
|---|---|---|
| title | String, bắt buộc | |
| description | String | |
| location | String | |
| startTime | Date, bắt buộc | |
| endTime | Date, bắt buộc | phải > startTime |
| createdBy | ObjectId → User, bắt buộc | |
| participants | [ObjectId → User] | |
| timestamps | | |

## 6. Quy tắc nghiệp vụ (kiểm tra ở backend)

1. Đăng ký tài khoản luôn ra role `user`. Admin đầu tiên tạo bằng `npm run seed` (đọc `ADMIN_EMAIL`, `ADMIN_PASSWORD` từ `.env`).
2. Đăng nhập: sai email/mật khẩu → 401; tài khoản bị khoá → 403 "Tài khoản đã bị khoá".
3. Middleware `auth` giải mã JWT **và đọc lại user trong DB** mỗi request; user không tồn tại hoặc bị khoá → 401/403.
4. Tạo sự kiện: user đang sở hữu ≥ 3 sự kiện → 400 "Bạn chỉ được tạo tối đa 3 sự kiện". Admin không giới hạn. Xoá sự kiện thì giải phóng lượt.
5. Sửa/xoá sự kiện: chỉ người tạo hoặc admin → còn lại 403.
6. Đăng ký tham gia: không được với sự kiện của chính mình, sự kiện đã bắt đầu (`startTime <= now`); admin không đăng ký (vai trò quản lý). Đăng ký trùng không lỗi (`$addToSet`). Hủy đăng ký luôn được.
7. Khoá: set `lockedAt = now`. Mở khoá: `lockedAt = null`. Không khoá/xoá được tài khoản admin.
8. Xoá tài khoản: chỉ khi `lockedAt` khác null và `now - lockedAt >= 30 ngày`, còn lại 400. Khi xoá: xoá mọi Event có `createdBy` = user, `$pull` user khỏi `participants` của mọi Event, rồi xoá User.

## 7. API

Lỗi trả về dạng `{ message }` với status phù hợp. Tất cả trừ register/login cần header `Authorization: Bearer <token>`.

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| POST | /api/auth/register | public | `{name,email,password}` → `{token,user}` |
| POST | /api/auth/login | public | `{email,password}` → `{token,user}` |
| GET | /api/auth/me | đăng nhập | user hiện tại |
| GET | /api/events | đăng nhập | mọi sự kiện, sort `startTime` tăng dần, populate `createdBy` (name) |
| GET | /api/events/mine | đăng nhập | `createdBy = me` hoặc `participants` chứa me, sort `startTime` |
| POST | /api/events | đăng nhập | tạo (quy tắc 4) |
| PUT | /api/events/:id | chủ/admin | sửa |
| DELETE | /api/events/:id | chủ/admin | xoá |
| GET | /api/events/:id/participants | chủ/admin | `[{ _id, name, email }]` theo thứ tự đăng ký |
| POST | /api/events/:id/register | user | đăng ký (quy tắc 6) |
| DELETE | /api/events/:id/register | đăng nhập | hủy đăng ký |
| GET | /api/users | admin | danh sách tài khoản (không có password) |
| PATCH | /api/users/:id/lock | admin | khoá |
| PATCH | /api/users/:id/unlock | admin | mở khoá |
| DELETE | /api/users/:id | admin | xoá (quy tắc 8) |

JWT payload `{ id }`, hết hạn 1 ngày, ký bằng `JWT_SECRET`.

## 8. Cấu trúc thư mục

```
backend/
  index.js            # kết nối mongoose, mount routes, error handler
  seed.js             # tạo admin
  .env                # MONGO_URI, JWT_SECRET, PORT=5000, ADMIN_EMAIL, ADMIN_PASSWORD (không commit)
  models/ User.js Event.js
  middleware/ auth.js        # auth, requireAdmin
  controllers/ authController.js eventController.js userController.js
  routes/ auth.js events.js users.js
frontend/src/
  api.js              # axios instance, gắn token từ localStorage
  AuthContext.js      # user hiện tại, login/logout
  App.js              # Navbar + routes
  pages/ Login.js Register.js Events.js MySchedule.js AdminUsers.js
  components/ EventList.js EventFormModal.js ProtectedRoute.js
```

Frontend gọi thẳng `http://localhost:5000/api` (đổi được bằng `REACT_APP_API_URL`); backend bật `cors()`. *(Đã bỏ CRA proxy: trường `"proxy"` làm dev server CRA 5 lỗi `allowedHosts` trên máy không có IP LAN private.)*

## 9. Giao diện

```
[EventManager]  Sự kiện | Lịch của tôi | (Admin: Quản lý TK)      Đạt ▾ Đăng xuất
─────────────────────────────────────────────────────────────────────
 Sự kiện                                        [+ Tạo sự kiện] (2/3)
 ── Thứ Ba 15/12/2026 ──
  09:00–11:00  Hội thảo AI · P.201 · bởi Lan · 12 người   [Đăng ký]
  14:00–16:00  Workshop React (của tôi)                    [Sửa] [Xoá]
```

- `/login`, `/register`: form React-Bootstrap; chưa đăng nhập thì mọi trang khác chuyển về `/login`.
- `/events`: `EventList` nhóm theo ngày (`toLocaleDateString('vi-VN')`). Nút theo ngữ cảnh: chủ/admin → Sửa/Xoá; user khác → Đăng ký/Hủy đăng ký; sự kiện đã qua hiển thị mờ, không có nút đăng ký. Bộ đếm "(n/3)" và nút Tạo bị vô hiệu khi đủ 3 (backend vẫn chặn).
- `/my-schedule`: cùng `EventList`, dữ liệu từ `/api/events/mine`, nhãn "Tôi tổ chức" / "Đã đăng ký".
- Tạo/sửa dùng `EventFormModal` (title, description, location, startTime, endTime bằng `datetime-local`).
- `/admin/users` (chỉ admin): bảng tên, email, role, trạng thái; nút Khoá/Mở khoá; nút Xoá chỉ bật khi khoá ≥ 30 ngày, nếu chưa thì hiện "còn N ngày".
- Xoá sự kiện/tài khoản: xác nhận bằng `Modal` React-Bootstrap.
- Lỗi từ API hiện bằng `Alert`.

## 10. Phần để người code tự quyết

- Kiểu hiển thị chi tiết (màu, badge, icon), độ dài tối thiểu mật khẩu (gợi ý 6).
- Kiểm thử: ít nhất một checklist thủ công cho các quy tắc ở mục 6 (giới hạn 3, khoá chặn token cũ, xoá ≥ 30 ngày dọn dữ liệu); test tự động tuỳ.
- Thời gian lưu UTC trong DB, hiển thị giờ địa phương.

## 11. Quyết định của Claude (chưa được người dùng xác nhận riêng)

- Admin không đăng ký tham gia sự kiện.
- Sự kiện đã bắt đầu thì không đăng ký được; vẫn hiển thị trên lịch chung (mờ).
- Người tạo sự kiện và admin xem được danh sách người tham gia (tên + email); user khác chỉ thấy **số** người. *(Bổ sung theo yêu cầu người dùng; việc kèm email và cho admin xem là quyết định của Claude.)*
- Dùng `cors` ở backend, không dùng CRA proxy (theo yêu cầu người dùng).
- Đăng nhập bằng email.
