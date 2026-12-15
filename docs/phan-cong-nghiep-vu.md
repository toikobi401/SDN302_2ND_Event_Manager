# Event Manager — Phân công

Cập nhật 14/12/2026. Nhóm 3 thành viên; mỗi người làm **trọn một mảng từ backend đến frontend** và chỉ sửa những file mình sở hữu.

- **Nghiệp vụ:** [quy-tac-nghiep-vu.md](quy-tac-nghiep-vu.md) (mã `BR-xx`). Khi file này và file quy tắc nghiệp vụ lệch nhau, theo file quy tắc nghiệp vụ.
- **Giao diện:** canvas thiết kế (link trong [AGENTS.md](../AGENTS.md)). Nhờ chủ repo chia sẻ nếu chưa mở được.
- **Không còn dùng để giao việc:** spec và plan trong `docs/superpowers/` đã cũ. Chỉ đọc khi cần ví dụ test.

| | Mảng | Mã BR phụ trách | Trang |
|---|---|---|---|
| **TV1** | Tài khoản, quyền truy cập & trang công khai | BR-01…09, BR-30, BR-41…45 | Đăng nhập, Đăng ký tài khoản, Hồ sơ, Quản lý tài khoản, Đang mở đăng ký, Chi tiết sự kiện |
| **TV2** | Sự kiện & thời gian | BR-10…29, BR-49 | Tạo / Sửa sự kiện, Quản lý sự kiện (admin) |
| **TV3** | Đăng ký tham gia & lịch | BR-31…40 | Sự kiện (lịch chung), Lịch của tôi, Đăng ký tham gia, Sự kiện tôi đã đăng ký, Người tham gia |

BR-46…48 (lỗi API, kiểm tra ở backend, hỏi xác nhận) là việc của **cả ba**.

---

## 0. Đã có sẵn

- **Khung backend MVC:** mọi route bên dưới **đã được nối sẵn** tới controller stub, trả `501 Chưa cài đặt`. Error handler nằm trong `app.js`.
- **Frontend:** mọi trang đã dựng theo canvas. Sáu trang TV1 đã gọi API thật: đăng nhập, đăng ký tài khoản, hồ sơ, quản lý tài khoản, đang mở đăng ký và chi tiết sự kiện. TV3 đã nối các luồng ghi ở mục trạng thái bên dưới. Từ 15/12/2026 mọi trang gọi API thật; `src/mocks/`, `src/testing/` và các test giao diện dựa trên chúng đã xoá.
- **Gọi API:** `frontend/src/api.js` (axios, gắn sẵn token) và `errMsg(err)`.
- **Model hiện có:** `User` và `Event` (bản mới theo BR-10, BR-17, BR-19, kèm `constants/categories.js`). `Event` chỉ kiểm tra ràng buộc không phụ thuộc thời điểm hiện tại; các quy tắc theo *now* (BR-20…26) TV2 kiểm tra ở controller. Đã có `Registration` (BR-32, BR-38: SĐT, ghi chú, unique theo cặp sự kiện + user).
- **Dữ liệu mẫu:** `backend/db/` đã theo mô hình mới: 9 tài khoản, 12 sự kiện đủ các trạng thái (ngày 18/12 có 3 sự kiện chồng giờ; sáng 16/12 có sự kiện đang diễn ra để demo vé, soát vé, link họp online), 18 lượt đăng ký. Kịch bản demo: README. Cách nhập xem README.
- **Đã cài:** express, mongoose, jsonwebtoken, bcryptjs, dotenv, cors, mongodb-memory-server, react-router-dom, axios.
- **Upload ảnh bìa đã sẵn:** `multer` đã cài. `middleware/upload.js` có `uploadCover` (đã gắn vào `POST/PUT /api/events`, trường file `cover`) và `removeUpload`. File lưu ở `backend/uploads/` (không commit); DB lưu đường dẫn `/uploads/<uuid>.jpg|png`; ảnh xem qua `GET /uploads/...`. Request lỗi thì error handler tự xoá ảnh vừa lưu.

## 1. Quy ước chung (cả nhóm)

**Git**
- **Các nhánh:**
  - `main`: bản ổn định để nộp và demo.
  - `development`: nhánh gộp code của cả nhóm.
  - Nhánh cá nhân: `tv1/...`, `tv2/...`, `tv3/...`.
- **Cấm push hoặc merge thẳng vào `main`.** Kể cả chủ repo cũng không push trực tiếp lên `main`.
- **Mỗi người chỉ push lên nhánh cá nhân của mình.** Không push lên nhánh của người khác, không push thẳng lên `development`.
- **Đưa code vào `development` bằng pull request** từ nhánh cá nhân; cần ít nhất 1 người khác review. Trước khi tạo PR, `npm test` của backend phải qua và frontend phải build được, để `development` luôn chạy được.
- **Tạo nhánh cá nhân từ `development`** và thường xuyên cập nhật từ `development` (`git pull origin development`), để giảm conflict.
- **`development` → `main`:** chỉ chủ repo làm, qua pull request, ở các mốc nộp bài hoặc demo mà cả nhóm đã thống nhất. **[đề xuất]**
- Chỉ sửa file mình sở hữu (dòng đầu mỗi file ghi chủ sở hữu). Cần sửa file dùng chung hoặc file người khác (`app.js`, `routes/*`, model, `App.js`, `api.js`) thì **báo trước** và ghi rõ trong PR.
- Commit message theo dạng `feat(backend): …`, `fix: …`, `docs: …`. Code liên quan tới một quy tắc thì ghi mã BR trong comment, test hoặc PR (ví dụ `// BR-22`).
- Không commit `.env`. Không cài thêm package khi chưa báo nhóm.

**Hình dạng một sự kiện trả về từ API.** Ai trả sự kiện cũng phải theo đúng hình dạng này, dùng hàm `toEventJSON` của TV2:

```js
{
  _id, title, description, category,              // category: 1 trong 6 danh mục (BR-17)
  startTime, endTime, regOpenAt, regCloseAt,      // ISO string (UTC)
  mode: 'offline' | 'online', location,           // location khi offline
  online: { platform, link, meetingId, password, guide },  // lọc theo người xem và thời điểm (BR-16, BR-49): người khác chỉ có { platform };
                                                           // đã đăng ký: có guide, có link/meetingId/password khi đang diễn ra; người tạo / admin: đủ
  capacity, registeredCount, coverUrl,            // coverUrl: null nếu không có ảnh
  createdBy: { _id, name },
  status: 'ended' | 'ongoing' | 'not_open' | 'closed' | 'full' | 'open',  // BR-27, backend tính
  isRegistered,                                   // người đang xem đã đăng ký chưa (false với khách)
  isOrganizer                                     // người đang xem có trong ban tổ chức không (BR-52); không trả danh sách ban tổ chức
}
```

**Hàm dùng chung ở backend.** Người sở hữu viết **trước tiên** và merge trong ngày đầu:

| Hàm / file | Chủ | Dùng bởi |
|---|---|---|
| `middleware/auth.js`: `auth`, `optionalAuth` (có token thì gắn `req.user`, không có thì cho qua), `requireAdmin`, `signToken`; `services/authService.js`, `models/RefreshSession.js`, `constants/auth.js`, `utils/tokens.js`, `utils/authCookies.js` theo BR-08 | TV1 | cả nhóm |
| `constants/categories.js`: danh sách 6 danh mục + màu | TV2 | TV1 (API danh mục), TV2 |
| `models/Event.js` (bản mới) và `utils/eventStatus.js`: `getEventStatus(event, registeredCount, now)` | TV2 | TV1, TV3 |
| `utils/eventJson.js`: `toEventJSON(event, { registeredCount, isRegistered, viewer, now })`, tự lọc thông tin online theo BR-16 / BR-49 | TV2 | TV1, TV3 |
| `models/Registration.js` và `utils/registrationStats.js`: `registrationStats(eventIds, userId)` → `{ counts: Map, mine: Set }` | TV3 | TV1, TV2 |
| `tests/helpers.js`: `setup`, `api`, `createUser` | TV1 | cả nhóm |

Frontend lấy danh mục từ `GET /api/public/categories` qua `CategoriesProvider` của TV1 trong `App.js`, không tự khai báo lại. `components/EventBits.js` của TV2 dùng context này cho nhãn/màu, và `assetUrl` trong `api.js` để ảnh `/uploads/...` trỏ về backend.

BR-08: `signToken(id, sessionId)` cần id phiên hợp lệ. Test của các thành viên nên tạo phiên qua API đăng ký/đăng nhập; chỉ ký JWT bằng id user sẽ không đủ để gọi route có `auth`.

**Thứ tự làm**
- **Ngày 1:** mỗi người merge phần dùng chung của mình ở bảng trên. Trong lúc chờ, test tạo user và token bằng `createUser()`.
- **Sau đó:** 3 người làm song song.
- **Frontend:**
  - TV2 làm `ConfirmModal` và `dateUtils` trước, để TV1 và TV3 dùng lại.
  - TV3 làm `EventList` trước, vì trang Chi tiết của TV1 dẫn về đó.

---

## TV1 — Tài khoản, quyền truy cập & trang công khai (Trần Bảo Lâm)

**Quy tắc phụ trách:** BR-01…09, BR-30, BR-41…45.
- Đăng ký tài khoản, đăng nhập, JWT, chặn tài khoản bị khoá ngay khi đang dùng.
- Hồ sơ cá nhân: đổi tên, đổi mật khẩu.
- Admin: khoá / mở khoá, xoá tài khoản sau 30 ngày bị khoá. Khi xoá thì dọn sự kiện của người đó, lượt đăng ký vào các sự kiện đó, và lượt đăng ký của chính người đó (BR-44).
- Khách xem được 2 trang công khai (BR-02); thông tin họp online bị ẩn theo người xem (BR-16).

**API**

| Method | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| POST | /api/auth/register · /api/auth/login | công khai | trả `{ token, user }`, cookie refresh HttpOnly; BR-08 |
| POST | /api/auth/refresh | cookie phiên | trả `{ token, user }`, đổi cookie refresh; BR-08 |
| POST | /api/auth/logout | cookie phiên (nếu có) | thu hồi phiên, xoá cookie; BR-08 |
| GET | /api/auth/me | đăng nhập | user hiện tại từ DB: `_id, name, email, role, lockedAt, createdAt, updatedAt`; không trả password hoặc `__v` (BR-06, BR-08, BR-09) |
| PATCH | /api/auth/me | đăng nhập | `{ name }` (BR-09) |
| PATCH | /api/auth/password | đăng nhập | `{ currentPassword, newPassword, confirmPassword }`; thành công trả `{ message }` (BR-09) |
| GET | /api/users | admin | trả mảng tài khoản gồm `_id, name, email, role, lockedAt, createdAt, updatedAt`, xếp theo `createdAt` tăng dần; không trả password (BR-41) |
| PATCH | /api/users/:id/lock · /unlock | admin | không cần body; trả user an toàn. Khoá đặt `lockedAt = now` và thu hồi mọi phiên; mở khoá đặt `null`. Cấm cả khoá/mở khoá admin (BR-08, BR-42, BR-45) |
| DELETE | /api/users/:id | admin | không cần body; user phải khoá đủ 30 × 24 giờ. Xoá sự kiện của user kèm ảnh bìa, mọi đăng ký vào các sự kiện đó, đăng ký của chính user và các phiên đăng nhập. Cấm xoá admin; thành công trả `{ message: 'Đã xoá tài khoản' }` (BR-08, BR-10, BR-30, BR-43…45) |
| GET | /api/public/categories | công khai | trả mảng `{ name, color }` theo thứ tự trong `constants/categories.js` của TV2; không cần token hoặc DB (BR-17) |
| GET | /api/public/events/open | công khai (`optionalAuth`) | `?q=&category=&mode=`; chỉ trả sự kiện `status = 'open'`, xếp theo `regCloseAt` tăng dần (cùng mốc thì `_id` tăng dần). Trả JSON sự kiện chung, `isRegistered` và thông tin online theo người xem; không cache response (BR-16, BR-27, BR-39, BR-49) |
| GET | /api/public/events/:id | công khai (`optionalAuth`) | trả JSON sự kiện chung ở mọi trạng thái, kèm `registeredCount`/`isRegistered`; thông tin online lọc bằng `toEventJSON`, không cache response. Id sai/không tồn tại trả `404 { message: 'Không tìm thấy' }` (BR-16, BR-18, BR-27, BR-49) |

`GET /api/public/events/open`: `q` tìm chuỗi con trong tên, không phân biệt hoa/thường, ký tự như `+`, `.`, `[` được tìm nguyên văn. Ba bộ lọc đều trim khoảng trắng; rỗng thì bỏ qua, `category`/`mode` so khớp chính xác. Không có kết quả trả `200 []`; tham số lặp thành mảng trả `400 { message: 'Bộ lọc không hợp lệ' }`. Chỉ đọc các bộ lọc này; trạng thái và giờ tính ở server, người xem lấy từ `optionalAuth`.

**Trang**
- **Đăng nhập / Đăng ký tài khoản:** sau khi đăng nhập, quay về trang trước đó (BR-02).
- **Hồ sơ cá nhân** (`/profile`).
- **Quản lý tài khoản** (`/admin/users`): API thật cho danh sách, khoá/mở khoá và xoá sau xác nhận; backend quyết định điều kiện xoá đủ 30 ngày.
- **Đang mở đăng ký** (`/open`): API thật, lưới thẻ sự kiện, tìm theo tên, lọc theo danh mục và hình thức. Bỏ qua response cũ khi đổi bộ lọc/người xem.
- **Chi tiết sự kiện** (`/events/:id`): API thật, khung đăng ký đổi theo `status` và `isRegistered`. Chưa mở thì hiện "Mở đăng ký lúc …"; khách thì hiện "Đăng nhập để đăng ký" và quay lại đúng sự kiện sau đăng nhập. Nút Đăng ký dẫn tới trang của TV3 bằng id thật; huỷ qua API TV3 sau xác nhận. Tải lại khi đến mốc thời gian tiếp theo hoặc cửa sổ được focus; không giữ thông tin online của người xem trước.
- **Thanh menu** trong `App.js`: theo canvas; avatar dẫn tới trang Hồ sơ; admin có thêm 2 mục quản lý.
- `AuthContext`, `ProtectedRoute` (chặn trang cần đăng nhập, chặn trang chỉ dành cho admin), và route công khai.

**File sở hữu**
- Backend: `middleware/auth.js`, `controllers/authController.js`, `controllers/userController.js`, `controllers/publicController.js`, `routes/auth.js`, `routes/users.js`, `routes/public.js`, `services/authService.js`, `services/userService.js`, `services/publicService.js`, `models/RefreshSession.js`, `constants/auth.js`, `utils/tokens.js`, `utils/authCookies.js`, `tests/helpers.js`, `tests/auth.test.js`, `tests/authSession.test.js`, `tests/authMe.test.js`, `tests/profileUpdate.test.js`, `tests/users.test.js`, `tests/usersDelete.test.js`, `tests/public.test.js`, `tests/publicEvents.test.js`, `tests/publicEventDetail.test.js`.
- Frontend: `App.js`, `AuthContext.js`, `AuthContext.test.js`, `CategoriesContext.js` (dùng chung), `api.js` (dùng chung), `api.test.js`, `components/AppNav.js`, `components/ProtectedRoute.js`, `pages/Login.js`, `pages/Register.js`, `pages/Profile.js`, `pages/AdminUsers.js`, `pages/OpenEvents.js`, `pages/EventDetail.js`, `__tests__/tv1Api.test.js`.
- Khác: `README.md` (tài khoản demo, hướng dẫn chạy).

**Nghiệm thu**
- [x] Test tích hợp frontend ba trang với HTTP client giả: quyền admin, khoá/mở khoá/xoá, xác nhận và lỗi API, đủ 30 ngày; danh mục/ảnh backend, lọc sự kiện và response trả muộn, lỗi/rỗng; đăng nhập giữ đường dẫn về chi tiết, đăng ký lần đầu bằng id thật, huỷ và tải lại, thay người xem và các mốc thời gian (BR-08, BR-16, BR-17, BR-30, BR-35, BR-39, BR-41…45, BR-48, BR-49; `__tests__/tv1Api.test.js`, `api.test.js`).
- [x] Test BR-39: danh sách đang mở chỉ trả `open`, xếp đúng `regCloseAt`, lọc tên/danh mục/hình thức, đếm đăng ký thực tế và lọc thông tin online theo người xem (BR-16, BR-27, BR-49; `tests/publicEvents.test.js`).
- [x] Test BR-17: API danh mục công khai trả đúng mảng `{ name, color }` từ constants của TV2; không xác thực hoặc kết nối DB, query không thay đổi danh mục (`tests/public.test.js`).
- [x] Test BR-08: access hết hạn → refresh và thử lại thành công; refresh token cũ/hết hạn bị từ chối; hai request refresh đồng thời chỉ một thành công; logout thu hồi phiên và JWT của phiên đó.
- [x] Test frontend BR-08: nhiều request cùng hết hạn chỉ refresh một lần; không lặp vô hạn; không refresh khi thiếu quyền (403); không xoá phiên vì lỗi mạng.
- [ ] Test: đăng ký có gửi `role` vẫn ra `user`; email trùng khác hoa thường → 409; token của user vừa bị khoá → 403; đổi mật khẩu sai mật khẩu hiện tại → 400.
- [x] Test: xoá tài khoản khoá 29 ngày hoặc thiếu 1 ms so với 30 ngày → 400; đúng 30 ngày → xoá đúng phạm vi BR-44, dọn phiên và ảnh bìa, giữ dữ liệu tài khoản khác (`tests/usersDelete.test.js`).
- [x] Test: khách/user chưa đăng ký chỉ thấy nền tảng online; người đã đăng ký thấy hướng dẫn, chỉ nhận `link`/`meetingId`/`password` khi Bắt đầu ≤ now < Kết thúc. Người tạo/admin luôn thấy đủ; id sai/không tồn tại trả 404 (`tests/publicEventDetail.test.js`, BR-16, BR-18, BR-49).
- [x] Bằng tay: khách mở trang Chi tiết → bấm Đăng ký → đăng nhập → quay lại đúng sự kiện (e2e Playwright 15/12/2026).

---

## TV2 — Sự kiện & thời gian (Nguyễn Công Vinh)

**Quy tắc phụ trách:** BR-10…29, BR-49 (lọc thông tin online trong `toEventJSON`).
- Các trường dữ liệu, quyền sửa/xoá. (BR-11 giới hạn 3 sự kiện đã bỏ.)
- Số chỗ không được nhỏ hơn số người đã đăng ký (BR-14).
- Xoá sự kiện thì xoá luôn các lượt đăng ký của nó.
- Thứ tự các mốc thời gian; khoá trường Mở ĐK khi đã mở (BR-21); chỉ gia hạn Đóng ĐK (BR-22); đóng sớm (BR-23); mở lại (BR-24).
- Sửa giờ sự kiện (BR-25); sự kiện đã bắt đầu thì không sửa (BR-26); trạng thái (BR-27); tab Sắp tới / Đã qua (BR-28).

**Model `Event` mới** (thay mảng `participants`): `title, description, category, startTime, endTime, regOpenAt, regCloseAt, mode, location, online { platform, link, meetingId, password, guide }, capacity, coverImage, createdBy, timestamps`.

**API**

| Method | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | /api/events | đăng nhập | `?tab=upcoming|past&q=&owner=`; mọi sự kiện, xếp theo `startTime`; dùng cho trang Sự kiện (TV3) và Quản lý sự kiện |
| POST | /api/events | đăng nhập | `multipart/form-data` (ảnh bìa); BR-10, BR-19, BR-20 |
| PUT | /api/events/:id | người tạo / admin | BR-13, BR-14, BR-21, BR-22, BR-25, BR-26 |
| DELETE | /api/events/:id | người tạo / admin | BR-15 (xoá kèm Registration) |
| POST | /api/events/:id/close | người tạo / admin | BR-23: `regCloseAt = now`, chỉ khi đang mở |
| (tĩnh) | /uploads/... | công khai | ảnh bìa; JPG/PNG ≤ 2 MB |

**Trang**
- **Tạo / Sửa sự kiện** (`/events/new`, `/events/:id/edit`): dùng chung `pages/EventForm.js`.
  - Trường bị khoá thì hiện tắt kèm lý do (BR-21, BR-26).
  - Đóng ĐK chỉ cho chọn mốc muộn hơn mốc hiện tại.
  - Trang Sửa có nút "Đóng đăng ký" (BR-23), số người tham gia, và vùng xoá sự kiện.
- **Quản lý sự kiện** (`/admin/events`): tab Sắp tới / Đã qua, tìm theo tên, lọc theo người tạo.
- **Component dùng chung:** `ConfirmModal`, `dateUtils` (`toLocalInput`, `formatTime`, `groupByDay`).

**File sở hữu**
- Backend: `models/Event.js`, `constants/categories.js`, `middleware/upload.js`, `tests/upload.test.js`, `utils/eventStatus.js`, `utils/eventJson.js`, `controllers/eventController.js`, `routes/events.js`, `tests/events.test.js` (gồm cả quy tắc thời gian), `db/events.json`.
- Frontend: `pages/EventForm.js`, `pages/AdminEvents.js`, `components/ConfirmModal.js`, `dateUtils.js`, `dateUtils.test.js`.

> **Trạng thái 15/12/2026:** TV3 viết hộ 5 API sự kiện (`eventController.js`, 8 test trong `tests/events.test.js`) và nối `EventForm`, `AdminEvents` với API thật. Form gửi multipart: ảnh ở trường `cover`, thông tin online dạng `online[link]`…; khi sửa, mốc thời gian nào không đổi thì không gửi (ô `datetime-local` chỉ tới phút, gửi lại sẽ bị coi là sửa Mở ĐK / lùi Đóng ĐK). Giảm số chỗ thì backend dồn số ghế (`seat`) về trong khoảng 1…capacity (BR-36).

**Nghiệm thu**
- [x] Test `getEventStatus`: đủ 6 trạng thái, đúng thứ tự xét trong BR-27.
- [x] Test các quy tắc thời gian (`tests/events.test.js`):
  - Đóng ĐK sau giờ bắt đầu → 400.
  - Sửa lùi Đóng ĐK → 400; gia hạn → 200.
  - Đóng sớm khi chưa mở → 400.
  - Đóng sớm rồi gia hạn → mở lại.
  - Dời giờ bắt đầu sớm hơn Đóng ĐK → 400.
  - Sửa sự kiện đã bắt đầu → 400.
  - Sửa Mở ĐK khi đã mở → 400.
- [x] Test: giảm số chỗ dưới số đã đăng ký → 400; người khác sửa → 403.
- [x] Test `toEventJSON` (`tests/eventJson.test.js`, `tests/publicEventDetail.test.js`): không lộ `online.link`/`password`/`meetingId` cho người không có quyền, và cho người đã đăng ký khi sự kiện chưa bắt đầu hoặc đã kết thúc (BR-49).
- [x] Bằng tay: `datetime-local` không lệch múi giờ khi sửa; upload ảnh > 2 MB bị từ chối (e2e Playwright 15/12/2026).
- [x] `db/events.json` có đủ các trường mới. Có ít nhất một sự kiện cho mỗi trạng thái: chưa mở, đang mở, hết chỗ, đã đóng, đã kết thúc.

---

## TV3 — Đăng ký tham gia & lịch (Lê Trần Trọng Đạt)

**Quy tắc phụ trách:** BR-31…40.

> **Trạng thái 15/12/2026:** backend xong (`registrationController`, `registrationStats`, 11 test). BR-36 dùng số ghế `seat` với index unique `{ event, seat }`. TV3 viết trước `utils/eventStatus.js` và `utils/eventJson.js` của TV2 theo đúng chữ ký ở mục 1 (có test `tests/eventJson.test.js`); TV2 dùng tiếp, sửa thì giữ chữ ký. Frontend TV3 đã gọi API thật cho `/events/mine`, `/registrations/mine`, đăng ký / sửa / huỷ, người tham gia. Form đăng ký lần đầu đã lấy chi tiết từ `GET /public/events/:id` của TV1 với id thật. Trang Sự kiện và nút Xoá dùng `GET /events`, `DELETE /events/:id` (15/12/2026); đã bỏ `isMockId`. Đã xoá `src/mocks/` và các test giao diện dựa trên nó.
- Ai được đăng ký: chỉ khi sự kiện đang mở, không phải sự kiện của mình, không phải admin, mỗi người một lượt (BR-31).
- Form: SĐT bắt buộc, ghi chú tối đa 300 ký tự (BR-32).
- Sửa thông tin đăng ký khi đăng ký chưa đóng (BR-34); huỷ trước giờ bắt đầu và trả lại chỗ (BR-35).
- Không vượt số chỗ khi nhiều người đăng ký cùng lúc (BR-36).
- SĐT và ghi chú chỉ người tạo và admin xem được (BR-37).
- Collection `Registration` (BR-38); các trang lịch (BR-39); nút trên thẻ sự kiện (BR-40).

**Model `Registration`:** `event, user, phone, note, timestamps`; unique index `(event, user)`.

**API**

| Method | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | /api/events/mine | đăng nhập | sự kiện mình tạo + sự kiện mình đã đăng ký, xếp theo `startTime` |
| POST | /api/events/:id/register | user | `{ phone, note }`; BR-31…33, BR-36 |
| PUT | /api/events/:id/register | user | sửa `{ phone, note }`; BR-34 |
| DELETE | /api/events/:id/register | user | BR-35 |
| GET | /api/registrations/mine | đăng nhập | `?tab=upcoming|past`; mỗi phần tử = `{ registration, event }` |
| GET | /api/events/:id/participants | người tạo / admin | `{ event, participants: [{ _id, name, email, phone, note, registeredAt }] }` theo thứ tự đăng ký (BR-37) |

**Trang**
- **Sự kiện** (`/events`) và **Lịch của tôi** (`/my-schedule`): 2 chế độ.
  - Chi tiết (mặc định): `EventList`, nhóm theo ngày.
  - Lịch: `EventCalendar`, gồm lịch tháng và dòng giờ của ngày được chọn.
  - Nút trên thẻ theo BR-40.
- **Đăng ký tham gia** (`/events/:id/register`): form, màn hình thành công, chế độ sửa thông tin.
- **Sự kiện tôi đã đăng ký** (`/my-registrations`): tab Sắp tới / Đã qua; sửa thông tin, huỷ đăng ký (hỏi xác nhận bằng `ConfirmModal`).
- **Người tham gia** (`/events/:id/participants`): bảng; API trả 403 thì hiện màn hình "không có quyền".

**File sở hữu**
- Backend: `models/Registration.js`, `tests/registration.model.test.js`, `utils/registrationStats.js`, `controllers/registrationController.js`, `routes/registrations.js`, `tests/registration.test.js`, `tests/eventJson.test.js`, `db/registrations.json`.
- Frontend: `pages/Events.js`, `pages/MySchedule.js`, `pages/EventRegister.js`, `pages/MyRegistrations.js`, `pages/Participants.js`, `components/EventList.js`, `components/EventCalendar.js`, `components/EventCalendar.test.js`, `components/TicketModal.js`, `pages/CheckIn.js` (vé, soát vé, BR-52…55).

**Nghiệm thu**
- [x] Test: đăng ký sự kiện của mình → 400; khi chưa mở / đã đóng / hết chỗ → 400; đăng ký lần 2 → 409; admin đăng ký → 403.
- [x] Test: hai request đăng ký cùng lúc vào chỗ cuối cùng → chỉ một request thành công (BR-36).
- [x] Test: sửa thông tin sau khi đóng đăng ký (hết hạn và đóng sớm) → 400 `Đăng ký đã đóng, không sửa được thông tin`; mở lại (TV2 gia hạn) thì sửa được; huỷ sau giờ bắt đầu → 400.
- [x] Test: người không phải người tạo gọi `/participants` → 403.
- [x] `db/registrations.json` khớp với `db/events.json`.
- [x] Bằng tay (e2e Playwright 15/12/2026): chuyển Chi tiết ↔ Lịch; chọn ngày trong lịch → hiện dòng giờ; bấm vào khối sự kiện → hiện thẻ chi tiết với đúng các nút theo quyền.
