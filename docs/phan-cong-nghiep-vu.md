# Event Manager — Phân công nghiệp vụ

Nhóm 3 thành viên. Mỗi người làm **trọn một mảng từ backend đến frontend**, chỉ sửa các file mình sở hữu.

- Thiết kế đầy đủ: [specs/2026-12-14-event-manager-design.md](superpowers/specs/2026-12-14-event-manager-design.md)
- Các bước chi tiết (test mẫu, kết quả mong đợi): [plans/2026-12-14-event-manager.md](superpowers/plans/2026-12-14-event-manager.md). Số Task bên dưới là số Task trong file plan.

| | Mảng | Backend | Frontend |
|---|---|---|---|
| **TV1** | Tài khoản & đăng nhập | đăng ký, đăng nhập, JWT, chặn tài khoản bị khoá | AuthContext, bảo vệ trang, Login, Register |
| **TV2** | Sự kiện | thêm/sửa/xoá, giới hạn 3 sự kiện, xem người tham gia | trang Sự kiện, danh sách theo ngày, form, danh sách người tham gia |
| **TV3** | Tham gia & quản trị | đăng ký tham gia, Lịch của tôi, admin quản lý tài khoản | trang Lịch của tôi, trang Quản lý tài khoản |

---

## Đã có sẵn (không cần làm)

- **DB:** `backend/models/User.js`, `backend/models/Event.js`, kết nối trong `backend/index.js`, `npm run seed` tạo admin.
- **Dữ liệu mẫu:** `backend/db/users.json`, `backend/db/events.json` — 6 tài khoản, 7 sự kiện phủ các tình huống demo (đủ 3 sự kiện, bị khoá 35 ngày / 5 ngày, sự kiện đã qua). Cách nhập và danh sách tài khoản: xem README.
- **Khung:** mọi route đã được mount, mọi trang đã có trong router. File của ai đang là stub trả `501 Chưa cài đặt` hoặc `TODO(TVx)`.
- **Dùng chung:** `backend/app.js` (error handler), `frontend/src/api.js` (axios gắn token, `errMsg(err)`), `frontend/src/App.js` (Navbar + routes).
- Tất cả dependency đã được cài sẵn. **Không ai cài thêm package** nếu chưa báo nhóm, để tránh conflict `package-lock.json`.

## Quy ước chung

**Git**
- `main` luôn chạy được. Mỗi người làm trên nhánh riêng: `tv1/auth`, `tv2/events`, `tv3/registration-admin`.
- Merge vào `main` bằng pull request, cần ít nhất 1 người khác review.
- Chỉ sửa file mình sở hữu (dòng đầu mỗi file ghi `Chủ sở hữu`). Nếu cần sửa file dùng chung thì báo nhóm trước.

**API**
- Lỗi luôn trả về `{ message }` bằng tiếng Việt. Chỉ cần `res.status(...).json({ message })`, hoặc để lỗi mongoose rơi xuống error handler có sẵn:
  - `CastError` → 404
  - `ValidationError` → 400
  - trùng key → 409
- `req.user` (do middleware `auth` của TV1 gắn) là document User đầy đủ: `_id`, `name`, `email`, `role`, `lockedAt`.
- Sự kiện trả về luôn populate `createdBy` → `{ _id, name }`. `participants` là mảng id.
- Password không bao giờ có trong response (schema đã đặt `select: false`).

**Thứ tự phụ thuộc**
- TV2 và TV3 cần `auth` của TV1 để gọi API thật. Vì vậy TV1 làm **middleware `auth` + `signToken` + test helpers trước**, merge sớm (mục tiêu trong ngày đầu).
- Trong lúc chờ, TV2 và TV3 vẫn viết được controller và test, vì test tạo user và token trực tiếp qua `createUser()` của helpers.
- Frontend: TV2 làm `EventList` và `ConfirmModal`, TV3 dùng lại. TV3 có thể dựng `AdminUsers` trước bằng `Modal` tạm.

---

## TV1 — Tài khoản & đăng nhập (plan Task 1 + Task 5)

**Nghiệp vụ**
1. Ai cũng tự đăng ký tài khoản được: nhập tên, email, mật khẩu. Tài khoản mới **luôn là `user`**, kể cả khi body gửi kèm `role`.
2. Email không phân biệt hoa thường và không được trùng. Trùng → 409 `Email đã được sử dụng`.
3. Đăng nhập bằng email + mật khẩu:
   - Sai → 401 `Email hoặc mật khẩu không đúng`
   - Tài khoản bị khoá (`lockedAt` khác null) → 403 `Tài khoản đã bị khoá`
4. Token JWT có payload `{ id }`, hết hạn sau 1 ngày.
5. Mỗi request, middleware `auth` **đọc lại user trong DB**, nên tài khoản vừa bị khoá bị chặn ngay dù token cũ còn hạn.
   - Không có token, token sai hoặc user không còn → 401 `Vui lòng đăng nhập`
   - User bị khoá → 403
6. `requireAdmin`: không phải admin → 403 `Không có quyền`.

**API**

| Method | Đường dẫn | Kết quả |
|---|---|---|
| POST | /api/auth/register | 201 `{ token, user }` |
| POST | /api/auth/login | 200 `{ token, user }` |
| GET | /api/auth/me | 200 `user` |

**Giao diện**
- **Login / Register:** form React-Bootstrap. Lỗi hiện bằng `Alert`. Thành công thì lưu token vào `localStorage.token` và chuyển sang `/events`.
- **AuthContext:** `useAuth()` trả `{ user, loading, login, register, logout }`. Khi mở app mà có token thì gọi `GET /auth/me`; lỗi thì xoá token. F5 vẫn giữ đăng nhập.
- **ProtectedRoute:**
  - Đang loading → `Spinner`
  - Chưa đăng nhập → `/login`
  - Có `adminOnly` mà không phải admin → `/events`

**File sở hữu**
- `backend/middleware/auth.js`
- `backend/controllers/authController.js`
- `backend/tests/helpers.js`, `backend/tests/auth.test.js`
- `frontend/src/AuthContext.js`
- `frontend/src/components/ProtectedRoute.js`
- `frontend/src/pages/Login.js`, `frontend/src/pages/Register.js`

**Thêm:** bổ sung README (tài khoản demo, ảnh chụp) và kiểm thử tay toàn hệ thống trước khi nộp.

**Nghiệm thu**
- [ ] `npm test` qua 8 test auth (xem plan Task 1).
- [ ] Đăng ký → vào `/events`; F5 vẫn đăng nhập; Đăng xuất → về `/login`.
- [ ] User đang đăng nhập bị admin khoá → thao tác tiếp theo báo `Tài khoản đã bị khoá`.
- [ ] User thường gõ `/admin/users` → bị chuyển về `/events`.

---

## TV2 — Sự kiện (plan Task 2 + Task 6)

**Nghiệp vụ**
1. Sự kiện gồm:
   - Bắt buộc: tiêu đề, thời gian bắt đầu, thời gian kết thúc. Kết thúc phải **sau** bắt đầu, nếu không → 400.
   - Không bắt buộc: mô tả, địa điểm.
2. **User chỉ được sở hữu tối đa 3 sự kiện.** Tạo cái thứ 4 → 400 `Bạn chỉ được tạo tối đa 3 sự kiện`. Xoá bớt thì được tạo lại. Admin không giới hạn.
3. Chỉ **người tạo hoặc admin** được sửa/xoá, người khác → 403 `Không có quyền`.
4. Khi sửa, chỉ nhận các trường `title`, `description`, `location`, `startTime`, `endTime`; mọi trường khác trong body bị bỏ qua.
   - Sửa bằng `event.set()` + `save()` để validator chạy. `findByIdAndUpdate` mặc định không chạy validator.
5. Danh sách sự kiện **xếp theo thời gian bắt đầu tăng dần**.
6. Id sai định dạng hoặc không tồn tại → 404.
7. **Người tạo sự kiện (và admin) xem được danh sách user đã tham gia** sự kiện đó: tên + email, theo thứ tự đăng ký. Người khác → 403 `Không có quyền`. Các user khác chỉ thấy **số** người tham gia.

**API**

| Method | Đường dẫn | Kết quả |
|---|---|---|
| GET | /api/events | mọi sự kiện, sort `startTime` |
| POST | /api/events | 201 event |
| PUT | /api/events/:id | 200 event |
| DELETE | /api/events/:id | 200 `{ message: 'Đã xoá' }` |
| GET | /api/events/:id/participants | 200 `[{ _id, name, email }]` (chủ/admin) |

**Giao diện**
- **Trang Sự kiện:**
  - Danh sách nhóm theo ngày.
  - Nút `+ Tạo sự kiện` kèm bộ đếm `(n/3)`, vô hiệu khi n ≥ 3. Admin không hiện bộ đếm.
- **`EventList({ events, onChanged })`**, dùng cho cả trang của TV3:
  - Mỗi dòng: giờ bắt đầu–kết thúc, tiêu đề, địa điểm, `bởi <tên>`, `<n> người`, badge `Tôi tổ chức` / `Đã đăng ký`.
  - Sự kiện đã bắt đầu hiển thị mờ.
  - Nút theo quyền:
    - Chủ sự kiện hoặc admin → Sửa / Xoá / `Người tham gia (n)`
    - User khác, sự kiện chưa bắt đầu → Đăng ký / Hủy đăng ký (gọi API của TV3)
    - Đã bắt đầu mà đã đăng ký → chỉ còn Hủy
  - Danh sách rỗng → `Chưa có sự kiện nào`.
- **`EventFormModal`:** dùng chung cho tạo và sửa, thời gian nhập bằng `datetime-local`.
- **`ConfirmModal`:** hỏi xác nhận trước khi xoá.
- **`ParticipantsModal({ show, eventId, onHide })`:** mở từ nút `Người tham gia (n)`, gọi `GET /events/:id/participants`, hiện bảng STT / Tên / Email. Rỗng → `Chưa có ai tham gia`.
- **`dateUtils`:** `groupByDay`, `formatTime`, `toLocalInput`. `toLocalInput` phải giữ giờ địa phương, có test.

**File sở hữu**
- `backend/controllers/eventController.js`, `backend/tests/events.test.js`
- `frontend/src/pages/Events.js`
- `frontend/src/components/EventList.js`, `frontend/src/components/EventFormModal.js`, `frontend/src/components/ConfirmModal.js`, `frontend/src/components/ParticipantsModal.js`
- `frontend/src/dateUtils.js`, `frontend/src/dateUtils.test.js`

**Nghiệm thu**
- [ ] `npm test` qua các test sự kiện (xem plan Task 2).
- [ ] Tạo đủ 3 sự kiện → nút Tạo bị vô hiệu; xoá 1 → bật lại.
- [ ] Sửa sự kiện → giờ trong form khớp giờ đang hiển thị, không lệch múi giờ.
- [ ] User B không thấy nút Sửa/Xoá trên sự kiện của user A; admin thì thấy.
- [ ] B và C đăng ký sự kiện của A → A bấm `Người tham gia (2)` thấy tên + email của B, C; B gọi thẳng `GET /api/events/:id/participants` → 403.

---

## TV3 — Tham gia & quản trị (plan Task 3 + Task 4 + Task 7)

**Nghiệp vụ: đăng ký tham gia**
1. User đăng ký tham gia sự kiện của người khác. Người tham gia được lưu vào mảng `participants` của sự kiện, dùng `$addToSet` nên đăng ký 2 lần cũng không bị trùng.
2. Không được đăng ký:
   - Sự kiện của chính mình → 400
   - Sự kiện đã bắt đầu (`startTime <= now`) → 400
   - Admin không đăng ký → 403
3. Hủy đăng ký lúc nào cũng được (`$pull`).
4. **Lịch của tôi** = sự kiện mình tạo + sự kiện mình đã đăng ký, xếp theo thời gian bắt đầu.

**Nghiệp vụ: admin quản lý tài khoản**
1. Admin xem danh sách tài khoản (không kèm password).
2. **Khoá:** đặt `lockedAt = now`. **Mở khoá:** đặt `lockedAt = null`. Không khoá được tài khoản admin.
3. **Xoá:** chỉ khi tài khoản đã **bị khoá từ 30 ngày trở lên**. Chưa khoá hoặc khoá chưa đủ 30 ngày → 400 `Chỉ xoá được tài khoản đã khoá từ 30 ngày`. Khi xoá, làm lần lượt:
   1. Xoá mọi sự kiện người đó tạo.
   2. Gỡ người đó khỏi `participants` của mọi sự kiện.
   3. Xoá tài khoản.
4. Không xoá được tài khoản admin.

**API**

| Method | Đường dẫn | Quyền | Kết quả |
|---|---|---|---|
| GET | /api/events/mine | đăng nhập | sự kiện của tôi, sort `startTime` |
| POST | /api/events/:id/register | user | 200 event |
| DELETE | /api/events/:id/register | đăng nhập | 200 event |
| GET | /api/users | admin | danh sách user |
| PATCH | /api/users/:id/lock | admin | 200 user |
| PATCH | /api/users/:id/unlock | admin | 200 user |
| DELETE | /api/users/:id | admin | 200 `{ message: 'Đã xoá' }` |

**Giao diện**
- **Lịch của tôi:** gọi `GET /events/mine` và hiển thị bằng `EventList` của TV2.
- **Quản lý tài khoản** (chỉ admin):
  - Bảng gồm: Tên, Email, Role, Trạng thái (`Hoạt động` / `Bị khoá từ dd/mm/yyyy`).
  - Nút Khoá / Mở khoá.
  - Nút Xoá chỉ bật khi đã khoá đủ 30 ngày. Chưa đủ thì hiện `còn N ngày`.
  - Xoá phải xác nhận qua `ConfirmModal`.
- **Cách demo khi chấm:** sửa `lockedAt` trong MongoDB lùi lại 31 ngày, nút Xoá sẽ bật.

**File sở hữu**
- `backend/controllers/registrationController.js`, `backend/controllers/userController.js`
- `backend/tests/registration.test.js`, `backend/tests/users.test.js`
- `frontend/src/pages/MySchedule.js`, `frontend/src/pages/AdminUsers.js`

**Nghiệm thu**
- [ ] `npm test` qua các test đăng ký tham gia và quản lý tài khoản (xem plan Task 3, 4).
- [ ] B đăng ký sự kiện của A → số người tăng 1, sự kiện xuất hiện trong Lịch của tôi của B; hủy → biến mất.
- [ ] Khoá B → B bị chặn ngay; Xoá B bị vô hiệu với dòng `còn 30 ngày`.
- [ ] Lùi `lockedAt` 31 ngày → xoá B thành công, sự kiện của B biến mất khỏi trang Sự kiện.
