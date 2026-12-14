# Event Manager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web quản lý sự kiện/lịch trình với hai role (admin, user), JWT, giới hạn 3 sự kiện/user, đăng ký tham gia, admin khoá/xoá tài khoản.

**Architecture:** Backend Express 5 + mongoose theo MVC (`models/ controllers/ routes/ middleware/`), `app.js` chỉ dựng app để test được, `index.js` kết nối DB và listen. Frontend CRA + React-Bootstrap, `react-router-dom` cho trang, `axios` gọi thẳng `http://localhost:5000/api` (backend bật `cors`), `AuthContext` giữ user.

**Tech Stack:** Node 24, Express 5, mongoose, jsonwebtoken, bcryptjs, dotenv, nodemon; test backend bằng `node:test` + `fetch` có sẵn + `mongodb-memory-server` (devDependency). React 19, react-bootstrap, react-router-dom, axios; test frontend bằng jest của CRA.

**Spec:** `docs/superpowers/specs/2026-12-14-event-manager-design.md` — đọc cùng plan này; mục 6 (quy tắc) và mục 7 (API) là nguồn sự thật.

## Global Constraints

- Mọi lỗi API trả về `{ message }` (tiếng Việt) với status phù hợp.
- Password không bao giờ có trong response (`select: false` trên schema).
- Giới hạn 3 sự kiện, phân quyền, khoá tài khoản đều kiểm tra ở **backend**; frontend chỉ ẩn/vô hiệu nút.
- JWT payload `{ id }`, `expiresIn: '1d'`, ký bằng `process.env.JWT_SECRET`.
- Env backend: `MONGO_URI`, `JWT_SECRET`, `PORT=5000`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. `.env` không commit.
- Express 5 tự chuyển lỗi của handler async sang error handler — không cần try/catch trong controller.
- Thời gian lưu UTC (Date), hiển thị `vi-VN` giờ địa phương.

## Review Focus

1. **`:id` không phải ObjectId hợp lệ** (`/api/events/abc`) → 404 `Không tìm thấy`, không phải 500 (CastError). Test ở Task 2.
2. **Đăng ký email đã tồn tại, khác hoa thường** (`A@x.com` sau `a@x.com`) → 409, không phải 500 (E11000). Test ở Task 1.
3. **PUT sự kiện với `endTime <= startTime`** → 400; `findByIdAndUpdate` không chạy validator mặc định, nên sửa bằng `doc.set()` + `save()`. Test ở Task 2.
4. **PUT gửi kèm `createdBy`/`participants`** → bị bỏ qua (chỉ nhận title, description, location, startTime, endTime). Test ở Task 2.
5. **Sửa sự kiện trên form `datetime-local`** → giờ hiện trong form phải là giờ địa phương, không lệch múi giờ (không dùng `toISOString().slice(0,16)`). Test ở Task 5 (`toLocalInput`).

---

### Task 1: Backend nền tảng + xác thực

**Files:**
- Modify: `backend/package.json`, `backend/.gitignore` (thêm `.env`)
- Create: `backend/.env.example`, `backend/app.js`, `backend/index.js` (đang trống), `backend/models/User.js`, `backend/models/Event.js`, `backend/middleware/auth.js`, `backend/controllers/authController.js`, `backend/routes/auth.js`
- Test: `backend/tests/helpers.js`, `backend/tests/auth.test.js`

**Interfaces:**
- Produces:
  - `models/User.js` → mongoose model `User` { name, email (unique, lowercase, trim), password (`select: false`), role `'user'|'admin'` mặc định `'user'`, lockedAt Date mặc định null, timestamps }.
  - `models/Event.js` → model `Event` { title*, description, location, startTime*, endTime* (validator: `> startTime`, message `Thời gian kết thúc phải sau thời gian bắt đầu`), createdBy* ref User, participants [ref User], timestamps }.
  - `middleware/auth.js` → `signToken(id: string): string`, `auth(req,res,next)` (gắn `req.user` đọc từ DB; thiếu/sai/hết hạn token hoặc user không tồn tại → 401 `Vui lòng đăng nhập`; `lockedAt` khác null → 403 `Tài khoản đã bị khoá`), `requireAdmin(req,res,next)` (không phải admin → 403 `Không có quyền`).
  - `app.js` → `module.exports = app`; `express.json()`, mount `/api/auth`, `/api/events`, `/api/users` (hai cái sau thêm ở Task 2–4), error handler cuối: `CastError` → 404 `Không tìm thấy`; `ValidationError` → 400 với message của lỗi đầu tiên; `err.code === 11000` → 409 `Email đã được sử dụng`; `err.status` → status đó; còn lại 500.
  - `tests/helpers.js` → `setup(): { url: () => string }` (đăng ký `before`/`beforeEach`/`after` của `node:test`: khởi động MongoMemoryServer, `mongoose.connect`, `app.listen(0)`, xoá DB trước mỗi test, dọn dẹp sau cùng; đặt `process.env.JWT_SECRET='test'` trước khi require app), `api(method, path, { token, body } = {}): Promise<{ status, body }>`, `createUser({ name, email, password='123456', role='user', lockedAt=null } = {}): Promise<{ user, token }>` (tạo trực tiếp qua model, email mặc định ngẫu nhiên).

- [ ] **Step 1: Cài đặt và script**

`cd backend && npm uninstall mongodb && npm i mongoose jsonwebtoken bcryptjs dotenv && npm i -D mongodb-memory-server`. Scripts: `"start": "nodemon index.js"`, `"test": "node --test"`, `"seed": "node seed.js"`. Thêm `.env` vào `.gitignore`; `.env.example` liệt kê 5 biến ở Global Constraints với giá trị mẫu.

- [ ] **Step 2: Viết test thất bại `backend/tests/auth.test.js`**

```js
test('register trả token + user role user, không có password', async () => {
  const r = await api('POST', '/api/auth/register', { body: { name: 'An', email: 'a@x.com', password: '123456', role: 'admin' } });
  assert.equal(r.status, 201);
  assert.ok(r.body.token);
  assert.equal(r.body.user.role, 'user');
  assert.equal(r.body.user.password, undefined);
});
test('register email trùng khác hoa thường → 409', ...)            // 'a@x.com' rồi 'A@X.com' → 409
test('register thiếu trường → 400', ...)                           // body {} → 400
test('login đúng → 200 + token; sai mật khẩu → 401', ...)
test('login tài khoản bị khoá → 403', ...)                         // createUser({ lockedAt: new Date() })
test('me với token hợp lệ → user hiện tại', ...)
test('me không token / token rác "abc" → 401', ...)
test('token cũ của user vừa bị khoá → 403', ...)                   // createUser, rồi User.updateOne lockedAt, gọi /me
```

- [ ] **Step 3: Chạy `cd backend && npm test`** — Expected: FAIL (thiếu `app.js`).

- [ ] **Step 4: Cài đặt models, `middleware/auth.js`, `authController` (`register`, `login`, `me`), `routes/auth.js`, `app.js`, `index.js`**

`register`: validate name/email/password có mặt (thiếu → 400 `Vui lòng nhập đủ thông tin`), luôn tạo role `user`, hash bằng `bcrypt.hash(pw, 10)`, trả 201 `{ token, user }`. `login`: `User.findOne({ email: email?.toLowerCase() }).select('+password')`; sai → 401 `Email hoặc mật khẩu không đúng`; khoá → 403. `index.js`: `require('dotenv').config()`, `mongoose.connect(MONGO_URI)` rồi `app.listen(PORT || 5000)`.

- [ ] **Step 5: Chạy `npm test`** — Expected: 8 test PASS.

- [ ] **Step 6: Commit** — `git add backend && git commit -m "feat(backend): auth with JWT and lock check"`

---

### Task 2: CRUD sự kiện + giới hạn 3

**Files:**
- Create: `backend/controllers/eventController.js`, `backend/routes/events.js`
- Modify: `backend/app.js` (mount `/api/events`)
- Test: `backend/tests/events.test.js`

**Interfaces:**
- Consumes: `auth`, `Event`, helpers từ Task 1.
- Produces: `GET /api/events` → `Event[]` sort `startTime` tăng, `createdBy` populate `{ _id, name }`, `participants` là mảng id. `POST /api/events` → 201 event. `PUT /api/events/:id` → 200 event. `DELETE /api/events/:id` → 200 `{ message: 'Đã xoá' }`. `GET /api/events/:id/participants` → `[{ _id, name, email }]` (`populate('participants', 'name email')`), chỉ chủ/admin. Tất cả qua `auth`.

- [ ] **Step 1: Viết test thất bại `backend/tests/events.test.js`**

```js
const ev = (h = 1) => ({ title: 'E', startTime: new Date(Date.now() + h*3600e3), endTime: new Date(Date.now() + (h+1)*3600e3) });
test('user tạo được 3 sự kiện, cái thứ 4 → 400 "Bạn chỉ được tạo tối đa 3 sự kiện"', ...)
test('xoá 1 sự kiện thì tạo lại được', ...)
test('admin tạo quá 3 vẫn được', ...)
test('GET /api/events sắp xếp theo startTime tăng dần, createdBy có name', ...)  // tạo ev(5), ev(1), ev(3)
test('endTime <= startTime khi tạo → 400', ...)
test('PUT endTime <= startTime → 400', ...)                    // Review Focus 3
test('PUT bỏ qua createdBy/participants trong body', ...)       // Review Focus 4: createdBy giữ nguyên
test('user khác sửa/xoá → 403; admin sửa/xoá → 200', ...)
test('participants: chủ và admin thấy [{_id,name,email}] đúng thứ tự, không có password; user khác → 403', ...)  // thêm participants trực tiếp qua Event.updateOne
test('id không hợp lệ "abc" → 404; id hợp lệ không tồn tại → 404', ...)  // Review Focus 1
test('chưa đăng nhập → 401', ...)
```

- [ ] **Step 2: Chạy `npm test`** — Expected: FAIL ở events.test.js.

- [ ] **Step 3: Cài đặt `list`, `create`, `update`, `remove` trong `eventController.js`**

Field cho phép: `['title','description','location','startTime','endTime']` (pick từ body). `create`: nếu `req.user.role !== 'admin'` và `Event.countDocuments({ createdBy: req.user._id }) >= 3` → 400. Lấy event bằng `findById`; null → 404 `Không tìm thấy`. Quyền sửa/xoá: `event.createdBy.equals(req.user._id) || req.user.role === 'admin'`, nếu không → 403 `Không có quyền`. `update` dùng `event.set(picked); await event.save()`.

- [ ] **Step 4: Chạy `npm test`** — Expected: tất cả PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat(backend): event CRUD with 3-event limit"`

---

### Task 3: Đăng ký tham gia + Lịch của tôi

**Files:**
- Modify: `backend/controllers/eventController.js`, `backend/routes/events.js` (`/mine` khai báo **trước** `/:id`)
- Test: `backend/tests/registration.test.js`

**Interfaces:**
- Produces: `GET /api/events/mine` → `Event[]` với `$or: [{ createdBy: me }, { participants: me }]`, sort `startTime`, populate như `list`. `POST /api/events/:id/register` → 200 event. `DELETE /api/events/:id/register` → 200 event.

- [ ] **Step 1: Viết test thất bại**

```js
test('đăng ký → participants chứa user; đăng ký lần 2 không trùng', ...)   // length === 1
test('đăng ký sự kiện của chính mình → 400', ...)
test('đăng ký sự kiện đã bắt đầu → 400', ...)                             // tạo trực tiếp qua Event.create với startTime quá khứ
test('admin đăng ký → 403', ...)
test('hủy đăng ký → participants không còn user', ...)
test('/mine gồm sự kiện mình tạo + đã đăng ký, không gồm sự kiện khác, theo startTime', ...)
```

- [ ] **Step 2: Chạy `npm test`** — Expected: FAIL.

- [ ] **Step 3: Cài đặt `mine`, `register`, `unregister`**

`register`: admin → 403 `Admin không đăng ký tham gia`; chủ sự kiện → 400 `Không thể đăng ký sự kiện của chính mình`; `startTime <= now` → 400 `Sự kiện đã bắt đầu`; sau đó `$addToSet`. `unregister`: `$pull`. Cả hai trả event mới (`{ new: true }`), không tồn tại → 404.

- [ ] **Step 4: Chạy `npm test`** — Expected: PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat(backend): event registration and my schedule"`

---

### Task 4: Quản lý tài khoản (admin) + seed

**Files:**
- Create: `backend/controllers/userController.js`, `backend/routes/users.js`, `backend/seed.js`
- Modify: `backend/app.js` (mount `/api/users` với `auth, requireAdmin`)
- Test: `backend/tests/users.test.js`

**Interfaces:**
- Produces: `GET /api/users` → `User[]` (sort `createdAt`), `PATCH /api/users/:id/lock` / `unlock` → user, `DELETE /api/users/:id` → `{ message: 'Đã xoá' }`. Hằng `LOCK_DAYS = 30` trong `userController.js`.

- [ ] **Step 1: Viết test thất bại**

```js
test('user thường gọi /api/users → 403', ...)
test('lock đặt lockedAt; unlock về null', ...)
test('lock/xoá tài khoản admin → 400', ...)
test('xoá tài khoản chưa khoá hoặc khoá < 30 ngày → 400', ...)            // lockedAt = now - 29 ngày
test('xoá tài khoản khoá ≥ 30 ngày: xoá user, sự kiện họ tạo, gỡ khỏi participants', ...)
// lockedAt = now - 30 ngày; trước đó user đó tạo 1 event và đăng ký 1 event của người khác
// sau xoá: User.findById → null; Event.countDocuments({createdBy}) === 0; event kia participants không chứa id
```

- [ ] **Step 2: Chạy `npm test`** — Expected: FAIL.

- [ ] **Step 3: Cài đặt `list`, `lock`, `unlock`, `remove`**

Không tìm thấy → 404. Target là admin → 400 `Không thể thao tác trên tài khoản admin`. `remove`: `!lockedAt || Date.now() - lockedAt < LOCK_DAYS*864e5` → 400 `Chỉ xoá được tài khoản đã khoá từ 30 ngày`; rồi `Event.deleteMany({ createdBy })`, `Event.updateMany({}, { $pull: { participants: id } })`, `user.deleteOne()`.

`seed.js`: dotenv, connect, nếu chưa có user email `ADMIN_EMAIL` thì tạo `{ name: 'Admin', role: 'admin' }` với password hash; log kết quả; disconnect.

- [ ] **Step 4: Chạy `npm test`** — Expected: tất cả PASS.

- [ ] **Step 5: Commit** — `git commit -m "feat(backend): admin user management and seed"`

---

### Task 5: Frontend nền tảng — routing, auth, đăng nhập/đăng ký

**Files:**
- Modify: `frontend/src/index.js` (import `bootstrap/dist/css/bootstrap.min.css`, bọc `BrowserRouter` + `AuthProvider`), `frontend/src/App.js`
- Delete: `frontend/src/App.css`, `frontend/src/logo.svg`, `frontend/src/App.test.js` (test mẫu CRA sẽ hỏng)
- Create: `frontend/src/api.js`, `frontend/src/AuthContext.js`, `frontend/src/dateUtils.js`, `frontend/src/components/ProtectedRoute.js`, `frontend/src/pages/Login.js`, `frontend/src/pages/Register.js`
- Test: `frontend/src/dateUtils.test.js`

**Interfaces:**
- Produces:
  - `api.js` → default axios instance `baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api'`, interceptor gắn `Authorization: Bearer ${localStorage.token}`; `errMsg(err): string` = `err.response?.data?.message || 'Có lỗi xảy ra'`.
  - `AuthContext.js` → `AuthProvider`, `useAuth(): { user, loading, login(email, password), register(name, email, password), logout() }`; `user` có `_id, name, email, role, lockedAt`. Khi mount có token → `GET /auth/me`, lỗi thì xoá token.
  - `ProtectedRoute` → `<ProtectedRoute adminOnly?>{children}</ProtectedRoute>`: đang loading → spinner; chưa đăng nhập → `<Navigate to="/login">`; `adminOnly` mà không phải admin → `<Navigate to="/events">`.
  - `dateUtils.js` → `groupByDay(events): Array<{ day: string, events: Event[] }>` (key = `new Date(startTime).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })`, giữ thứ tự đầu vào), `formatTime(date): string` (`HH:mm` vi-VN), `toLocalInput(date): string` (`YYYY-MM-DDTHH:mm` giờ địa phương).
  - `App.js` → Navbar (Sự kiện, Lịch của tôi, Quản lý TK nếu admin, tên + Đăng xuất); routes `/login`, `/register`, `/events`, `/my-schedule`, `/admin/users`, `*` → `/events`.

- [ ] **Step 1: Cài đặt** — `cd frontend && npm i react-router-dom axios`

- [ ] **Step 2: Viết test thất bại `frontend/src/dateUtils.test.js`**

```js
test('toLocalInput giữ giờ địa phương', () => {
  const d = new Date(2026, 11, 15, 9, 5);           // 15/12/2026 09:05 local
  expect(toLocalInput(d)).toBe('2026-12-15T09:05');
  expect(new Date(toLocalInput(d)).getTime()).toBe(d.getTime());
});
test('groupByDay gom theo ngày, giữ thứ tự', () => {
  const e = (d, h) => ({ _id: `${d}${h}`, startTime: new Date(2026, 11, d, h).toISOString() });
  const g = groupByDay([e(15, 9), e(15, 14), e(18, 8)]);
  expect(g).toHaveLength(2);
  expect(g[0].events.map(x => x._id)).toEqual(['159', '1514']);
});
```

- [ ] **Step 3: Chạy `CI=true npm test`** — Expected: FAIL (thiếu module).

- [ ] **Step 4: Cài đặt `dateUtils.js`, `api.js`, `AuthContext.js`, `ProtectedRoute.js`, `Login.js`, `Register.js`, `App.js`, sửa `index.js`**

Login/Register: `Form` + `Alert` hiển thị `errMsg`; thành công → navigate `/events`. Trang `/events`, `/my-schedule`, `/admin/users` tạm là placeholder `<h3>` (Task 6–7 thay).

- [ ] **Step 5: Chạy `CI=true npm test`** — Expected: PASS. Chạy `npm run build` — Expected: build thành công, không lỗi ESLint.

- [ ] **Step 6: Kiểm tra tay** — backend `npm start` (cần `.env` với `MONGO_URI` thật), frontend `npm start`: đăng ký → vào `/events`; F5 vẫn đăng nhập; Đăng xuất → về `/login`.

- [ ] **Step 7: Commit** — `git commit -m "feat(frontend): routing, auth context, login/register"`

---

### Task 6: Trang Sự kiện + Lịch của tôi

**Files:**
- Create: `frontend/src/components/EventList.js`, `frontend/src/components/EventFormModal.js`, `frontend/src/components/ConfirmModal.js`, `frontend/src/components/ParticipantsModal.js`, `frontend/src/pages/Events.js`, `frontend/src/pages/MySchedule.js`
- Modify: `frontend/src/App.js` (thay placeholder)

**Interfaces:**
- Consumes: `api`, `errMsg`, `useAuth`, `groupByDay`, `formatTime`, `toLocalInput`.
- Produces:
  - `ConfirmModal({ show, title, body, onConfirm, onHide })` — dùng lại ở Task 7.
  - `EventFormModal({ show, event, onHide, onSaved })` — `event` null = tạo (`POST /events`), có = sửa (`PUT /events/:id`); các trường title, description, location, startTime, endTime (`type="datetime-local"`, giá trị qua `toLocalInput`, gửi `new Date(value).toISOString()`); lỗi API hiện `Alert` trong modal.
  - `EventList({ events, onChanged })` — nhóm theo ngày; mỗi dòng: `formatTime(start)–formatTime(end)`, title, location, `bởi {createdBy.name}`, `{participants.length} người`; badge `Tôi tổ chức` / `Đã đăng ký`; sự kiện đã bắt đầu có class `opacity-50`. Nút: chủ hoặc admin → Sửa (mở `EventFormModal`) / Xoá (qua `ConfirmModal`) / `Người tham gia (n)` (mở `ParticipantsModal({ show, eventId, onHide })`: bảng STT / Tên / Email, rỗng → `Chưa có ai tham gia`); user khác, sự kiện chưa bắt đầu → Đăng ký hoặc Hủy đăng ký; sự kiện đã bắt đầu mà đã đăng ký → chỉ Hủy. Mọi thao tác thành công gọi `onChanged()`; lỗi hiện `Alert` phía trên danh sách. Rỗng → `Chưa có sự kiện nào`.
  - `Events` — tải `GET /events`; nút `+ Tạo sự kiện` kèm `(n/3)` với user (n = số event có `createdBy._id === user._id`), vô hiệu khi n ≥ 3; admin không hiện bộ đếm.
  - `MySchedule` — tải `GET /events/mine`, dùng `EventList`.

- [ ] **Step 1: Cài đặt các component và trang trên**

- [ ] **Step 2: Chạy `npm run build`** — Expected: thành công, không cảnh báo ESLint.

- [ ] **Step 3: Kiểm tra tay** (2 tài khoản user A, B):
  - A tạo 3 sự kiện → nút Tạo bị vô hiệu, hiện `(3/3)`; xoá 1 → bật lại.
  - Danh sách nhóm theo ngày, đúng thứ tự giờ; sửa một sự kiện → giờ trong form khớp giờ đang hiển thị (Review Focus 5).
  - B đăng ký sự kiện của A → số người +1, badge `Đã đăng ký`, xuất hiện trong Lịch của tôi của B; hủy → biến mất.
  - B không thấy nút Sửa/Xoá trên sự kiện của A.
  - B đăng ký sự kiện của A → A bấm `Người tham gia (1)` thấy tên + email của B.

- [ ] **Step 4: Commit** — `git commit -m "feat(frontend): events and my schedule pages"`

---

### Task 7: Trang quản lý tài khoản (admin)

**Files:**
- Create: `frontend/src/pages/AdminUsers.js`
- Modify: `frontend/src/App.js` (thay placeholder, route bọc `<ProtectedRoute adminOnly>`)

**Interfaces:**
- Consumes: `api`, `errMsg`, `ConfirmModal`.
- Produces: bảng (Tên, Email, Role, Trạng thái `Hoạt động` / `Bị khoá từ dd/mm/yyyy`, Thao tác). Với tài khoản không phải admin: nút Khoá hoặc Mở khoá; nút Xoá chỉ bật khi đã khoá đủ 30 ngày, nếu không hiện `còn N ngày` với `N = Math.ceil(30 - (Date.now() - new Date(lockedAt)) / 864e5)`. Xoá qua `ConfirmModal`. Sau mỗi thao tác tải lại danh sách.

- [ ] **Step 1: Cài đặt `AdminUsers.js`**

- [ ] **Step 2: Chạy `npm run build`** — Expected: thành công.

- [ ] **Step 3: Kiểm tra tay** — `cd backend && npm run seed`, đăng nhập admin:
  - Khoá user B → B (đang đăng nhập ở tab khác) thao tác tiếp bị lỗi `Tài khoản đã bị khoá`; đăng nhập lại bị từ chối.
  - Xoá B bị vô hiệu, hiện `còn 30 ngày`. Sửa `lockedAt` của B trong DB lùi 31 ngày → tải lại, Xoá bật; xoá → sự kiện của B biến mất khỏi `/events`.
  - User thường vào `/admin/users` → chuyển về `/events`; admin sửa/xoá được sự kiện của người khác.

- [ ] **Step 4: Commit** — `git commit -m "feat(frontend): admin user management page"`
