// API giả cho mockup: mỗi hàm ứng với một endpoint trong docs/phan-cong-nghiep-vu.md, chạy trên dữ liệu trong bộ nhớ
// (tải lại trang là về dữ liệu gốc). Lỗi ném ra có dạng giống axios để errMsg() trong src/api.js dùng được ngay.
// Khi nối API thật: thay thân từng hàm bằng dòng TODO ngay trên nó; các trang không phải sửa.
import { CATEGORIES, NOW_ISO, events, registrations, users } from './data';

const DAY = 864e5;
const wait = (v) => new Promise((ok) => setTimeout(() => ok(v === undefined ? v : JSON.parse(JSON.stringify(v))), 120));
const fail = (status, message) => Promise.reject({ response: { status, data: { message } } });
const now = () => new Date(NOW_ISO); // TODO(cả nhóm): API thật dùng giờ server, bỏ mốc cố định này
const d = (x) => new Date(x);
const pub = ({ password, ...u }) => u;
// Đăng nhập là thật (TV1); các trang còn mock cần biết người đang đăng nhập → ghép theo email với dữ liệu mẫu.
// Test không có backend thì dùng localStorage 'mockUserId'.
let realUser = null;
export function syncMockUser(user) { realUser = user || null; }
const me = () => (realUser
  ? users.find((u) => u.email === realUser.email) || null
  : users.find((u) => u._id === localStorage.getItem('mockUserId')) || null);
const countOf = (id) => registrations.filter((r) => r.event === id).length;
const isMine = (e, u) => !!u && (e.createdBy === u._id || u.role === 'admin');

// BR-27 — thứ tự xét: Đã kết thúc > Đang diễn ra > Chưa mở ĐK > Đã đóng ĐK > Hết chỗ > Đang mở
export function statusOf(e, count = countOf(e._id), at = now()) {
  if (at >= d(e.endTime)) return 'ended';
  if (at >= d(e.startTime)) return 'ongoing';
  if (at < d(e.regOpenAt)) return 'not_open';
  if (at >= d(e.regCloseAt)) return 'closed';
  if (count >= e.capacity) return 'full';
  return 'open';
}

// Giống toEventJSON của TV2: thêm registeredCount, status, isRegistered; lọc thông tin online theo BR-16, BR-49
function toEventJSON(e, viewer = me()) {
  const at = now(), count = countOf(e._id), status = statusOf(e, count, at);
  const isRegistered = !!viewer && registrations.some((r) => r.event === e._id && r.user === viewer._id);
  const owner = users.find((u) => u._id === e.createdBy);
  const out = { ...e, createdBy: { _id: owner._id, name: owner.name }, registeredCount: count, status, isRegistered, coverUrl: e.coverImage };
  delete out.coverImage;
  if (e.mode === 'online') {
    const o = e.online, full = isMine(e, viewer), live = status === 'ongoing';
    out.online = full ? { ...o } : isRegistered ? { platform: o.platform, guide: o.guide, ...(live ? { link: o.link, meetingId: o.meetingId, password: o.password } : {}) } : { platform: o.platform };
  }
  return out;
}

function needLogin() {
  const u = me();
  if (!u) return [null, fail(401, 'Vui lòng đăng nhập')];
  if (u.lockedAt) return [null, fail(403, 'Tài khoản đã bị khoá')];
  return [u, null];
}
const byStart = (a, b) => d(a.startTime) - d(b.startTime);
const tabFilter = (tab) => (e) => !tab || (tab === 'past' ? d(e.endTime) <= now() : d(e.endTime) > now());

// ---------- Tài khoản (TV1) ----------
// TODO(TV1): api.post('/auth/login', { email, password }) → { token, user }; lưu token vào localStorage 'token'
export function login(email, password) {
  const u = users.find((x) => x.email === String(email || '').trim().toLowerCase());
  if (!u || u.password !== password) return fail(401, 'Email hoặc mật khẩu không đúng');
  if (u.lockedAt) return fail(403, 'Tài khoản đã bị khoá');
  localStorage.setItem('mockUserId', u._id);
  return wait({ token: 'mock-token', user: pub(u) });
}
// TODO(TV1): api.post('/auth/register', { name, email, password })
export function registerAccount({ name, email, password }) {
  if (!name?.trim() || !email?.trim() || !password) return fail(400, 'Vui lòng nhập đủ thông tin');
  if (password.length < 6) return fail(400, 'Mật khẩu tối thiểu 6 ký tự');
  const mail = email.trim().toLowerCase();
  if (users.some((u) => u.email === mail)) return fail(409, 'Email đã được sử dụng');
  const u = { _id: 'u' + (users.length + 1) + Date.now(), name: name.trim(), email: mail, password, role: 'user', lockedAt: null, createdAt: now().toISOString() };
  users.push(u);
  localStorage.setItem('mockUserId', u._id);
  return wait({ token: 'mock-token', user: pub(u) });
}
// TODO(TV1): api.get('/auth/me')
export function getMe() { const [u, err] = needLogin(); return err || wait(pub(u)); }
export function logoutMock() { localStorage.removeItem('mockUserId'); }
// TODO(TV1): api.patch('/auth/me', { name })
export function updateMe({ name }) {
  const [u, err] = needLogin(); if (err) return err;
  if (!name?.trim()) return fail(400, 'Vui lòng nhập họ tên');
  u.name = name.trim();
  return wait(pub(u));
}
// TODO(TV1): api.patch('/auth/password', { currentPassword, newPassword })
export function changePassword({ currentPassword, newPassword }) {
  const [u, err] = needLogin(); if (err) return err;
  if (u.password !== currentPassword) return fail(400, 'Mật khẩu hiện tại không đúng');
  if (!newPassword || newPassword.length < 6) return fail(400, 'Mật khẩu mới tối thiểu 6 ký tự');
  if (newPassword === currentPassword) return fail(400, 'Mật khẩu mới phải khác mật khẩu hiện tại');
  u.password = newPassword;
  return wait({ message: 'Đã đổi mật khẩu' });
}

// ---------- Công khai (TV1) ----------
// TODO(TV1): api.get('/public/categories')
export const getCategories = () => wait(CATEGORIES);
// TODO(TV1): api.get('/public/events/open', { params: { q, category, mode } })
export function getOpenEvents({ q = '', category = '', mode = '' } = {}) {
  const list = events.filter((e) => statusOf(e) === 'open')
    .filter((e) => (!q || e.title.toLowerCase().includes(q.toLowerCase())) && (!category || e.category === category) && (!mode || e.mode === mode))
    .sort((a, b) => d(a.regCloseAt) - d(b.regCloseAt));
  return wait(list.map((e) => toEventJSON(e)));
}
// TODO(TV1): api.get(`/public/events/${id}`)
export function getEvent(id) {
  const e = events.find((x) => x._id === id);
  return e ? wait(toEventJSON(e)) : fail(404, 'Không tìm thấy');
}

// ---------- Sự kiện (TV2) ----------
// TODO(TV2): api.get('/events', { params: { tab, q, owner } })
export function listEvents({ tab = '', q = '', owner = '' } = {}) {
  const [, err] = needLogin(); if (err) return err;
  const list = events.filter(tabFilter(tab)).filter((e) => (!q || e.title.toLowerCase().includes(q.toLowerCase())) && (!owner || e.createdBy === owner)).sort(byStart);
  return wait(list.map((e) => toEventJSON(e)));
}

function checkFields(b) {
  if (!b.title?.trim()) return 'Vui lòng nhập tên sự kiện';
  if (!CATEGORIES.some((c) => c.name === b.category)) return 'Vui lòng chọn danh mục';
  for (const [k, m] of [['startTime', 'thời gian bắt đầu'], ['endTime', 'thời gian kết thúc'], ['regOpenAt', 'thời điểm mở đăng ký'], ['regCloseAt', 'thời điểm đóng đăng ký']]) if (!b[k]) return 'Vui lòng nhập ' + m;
  if (d(b.endTime) <= d(b.startTime)) return 'Thời gian kết thúc phải sau thời gian bắt đầu';
  if (d(b.regCloseAt) <= d(b.regOpenAt)) return 'Thời điểm đóng đăng ký phải sau thời điểm mở đăng ký';
  if (d(b.regCloseAt) > d(b.startTime)) return 'Đăng ký phải đóng trước hoặc đúng giờ bắt đầu sự kiện';
  if (b.mode === 'offline' && !b.location?.trim()) return 'Vui lòng nhập địa điểm';
  if (b.mode === 'online' && !/^https?:\/\/\S+$/.test(b.online?.link || '')) return 'Vui lòng nhập link cuộc họp hợp lệ';
  if (!Number.isInteger(Number(b.capacity)) || Number(b.capacity) < 1) return 'Số chỗ tối đa phải là số nguyên từ 1 trở lên';
  return null;
}
const pick = (b) => ({ title: b.title?.trim(), description: b.description || '', category: b.category, startTime: b.startTime, endTime: b.endTime, regOpenAt: b.regOpenAt, regCloseAt: b.regCloseAt,
  mode: b.mode, location: b.mode === 'offline' ? b.location?.trim() : undefined, online: b.mode === 'online' ? { ...b.online } : undefined, capacity: Number(b.capacity) });

// TODO(TV2): gửi multipart: const fd = new FormData(); …fd.append('cover', file); api.post('/events', fd)
export function createEvent(body, coverFile) {
  const [u, err] = needLogin(); if (err) return err;
  const msg = checkFields(body); if (msg) return fail(400, msg);
  if (d(body.startTime) <= now()) return fail(400, 'Giờ bắt đầu phải ở tương lai'); // BR-20
  if (d(body.regCloseAt) <= now()) return fail(400, 'Thời điểm đóng đăng ký phải ở tương lai');
  const e = { _id: 'e' + Date.now(), ...pick(body), coverImage: coverFile ? URL.createObjectURL(coverFile) : null, createdBy: u._id };
  events.push(e);
  return wait(toEventJSON(e));
}
// TODO(TV2): api.put(`/events/${id}`, formData)
export function updateEvent(id, body, coverFile) {
  const [u, err] = needLogin(); if (err) return err;
  const e = events.find((x) => x._id === id); if (!e) return fail(404, 'Không tìm thấy');
  if (!isMine(e, u)) return fail(403, 'Không có quyền');
  if (now() >= d(e.startTime)) return fail(400, 'Sự kiện đã bắt đầu, không sửa được nữa'); // BR-26
  const next = { ...e, ...pick(body) };
  const msg = checkFields(next); if (msg) return fail(400, msg);
  if (d(next.regOpenAt).getTime() !== d(e.regOpenAt).getTime() && now() >= d(e.regOpenAt)) return fail(400, 'Đăng ký đã mở, không sửa được thời điểm mở (BR-21)');
  if (d(next.regCloseAt) < d(e.regCloseAt)) return fail(400, 'Chỉ được gia hạn thời điểm đóng đăng ký; muốn đóng sớm hãy dùng nút Đóng đăng ký (BR-22)');
  if (d(next.regCloseAt).getTime() !== d(e.regCloseAt).getTime() && d(next.regCloseAt) <= now()) return fail(400, 'Mốc gia hạn phải ở tương lai');
  if (d(next.startTime) <= now()) return fail(400, 'Giờ bắt đầu mới phải ở tương lai'); // BR-25
  if (next.capacity < countOf(id)) return fail(400, `Số chỗ không được nhỏ hơn ${countOf(id)} người đã đăng ký`); // BR-14
  Object.assign(e, pick(body), coverFile ? { coverImage: URL.createObjectURL(coverFile) } : {});
  return wait(toEventJSON(e));
}
// TODO(TV2): api.delete(`/events/${id}`)
export function deleteEvent(id) {
  const [u, err] = needLogin(); if (err) return err;
  const i = events.findIndex((x) => x._id === id); if (i < 0) return fail(404, 'Không tìm thấy');
  if (!isMine(events[i], u)) return fail(403, 'Không có quyền');
  events.splice(i, 1);
  for (let k = registrations.length - 1; k >= 0; k--) if (registrations[k].event === id) registrations.splice(k, 1); // BR-15
  return wait({ message: 'Đã xoá' });
}
// TODO(TV2): api.post(`/events/${id}/close`)
export function closeRegistration(id) {
  const [u, err] = needLogin(); if (err) return err;
  const e = events.find((x) => x._id === id); if (!e) return fail(404, 'Không tìm thấy');
  if (!isMine(e, u)) return fail(403, 'Không có quyền');
  if (!['open', 'full'].includes(statusOf(e))) return fail(400, 'Chỉ đóng được khi đăng ký đang mở (BR-23)');
  e.regCloseAt = now().toISOString();
  return wait(toEventJSON(e));
}

// ---------- Đăng ký tham gia (TV3) ----------
// TODO(TV3): api.get('/events/mine')
export function mineEvents() {
  const [u, err] = needLogin(); if (err) return err;
  const mine = new Set(registrations.filter((r) => r.user === u._id).map((r) => r.event));
  return wait(events.filter((e) => e.createdBy === u._id || mine.has(e._id)).sort(byStart).map((e) => toEventJSON(e)));
}
const REASON = { not_open: 'Sự kiện chưa mở đăng ký', closed: 'Sự kiện đã đóng đăng ký', full: 'Sự kiện đã hết chỗ', ongoing: 'Sự kiện đã bắt đầu', ended: 'Sự kiện đã kết thúc' };
function checkForm({ phone, note }) {
  const p = String(phone || '').replace(/[\s.-]/g, '');
  if (!p) return [null, 'Vui lòng nhập số điện thoại'];
  if (!/^0\d{9}$/.test(p)) return [null, 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0'];
  if ((note || '').length > 300) return [null, 'Ghi chú tối đa 300 ký tự'];
  return [{ phone: p, note: (note || '').trim() }, null];
}
// TODO(TV3): api.post(`/events/${eventId}/register`, { phone, note })
export function register(eventId, form) {
  const [u, err] = needLogin(); if (err) return err;
  const e = events.find((x) => x._id === eventId); if (!e) return fail(404, 'Không tìm thấy');
  if (u.role === 'admin') return fail(403, 'Admin không đăng ký tham gia'); // BR-03
  if (e.createdBy === u._id) return fail(400, 'Không thể đăng ký sự kiện của chính mình');
  if (registrations.some((r) => r.event === eventId && r.user === u._id)) return fail(409, 'Bạn đã đăng ký sự kiện này');
  const st = statusOf(e); if (st !== 'open') return fail(400, REASON[st]);
  const [v, m] = checkForm(form); if (m) return fail(400, m);
  const r = { _id: 'r' + Date.now(), event: eventId, user: u._id, ...v, createdAt: now().toISOString() };
  registrations.push(r);
  return wait(r);
}
// TODO(TV3): api.put(`/events/${eventId}/register`, { phone, note })
export function updateRegistration(eventId, form) {
  const [u, err] = needLogin(); if (err) return err;
  const e = events.find((x) => x._id === eventId), r = registrations.find((x) => x.event === eventId && x.user === u._id);
  if (!e || !r) return fail(404, 'Không tìm thấy');
  if (now() >= d(e.regCloseAt)) return fail(400, 'Đăng ký đã đóng, không sửa được thông tin'); // BR-34
  const [v, m] = checkForm(form); if (m) return fail(400, m);
  Object.assign(r, v);
  return wait(r);
}
// TODO(TV3): api.delete(`/events/${eventId}/register`)
export function cancelRegistration(eventId) {
  const [u, err] = needLogin(); if (err) return err;
  const e = events.find((x) => x._id === eventId), i = registrations.findIndex((x) => x.event === eventId && x.user === u._id);
  if (!e || i < 0) return fail(404, 'Không tìm thấy');
  if (now() >= d(e.startTime)) return fail(400, 'Sự kiện đã bắt đầu, không huỷ được'); // BR-35
  registrations.splice(i, 1);
  return wait({ message: 'Đã huỷ đăng ký' });
}
// TODO(TV3): api.get('/registrations/mine', { params: { tab } }) → [{ registration, event }]
export function myRegistrations({ tab = '' } = {}) {
  const [u, err] = needLogin(); if (err) return err;
  const list = registrations.filter((r) => r.user === u._id).map((r) => ({ registration: r, event: events.find((e) => e._id === r.event) }))
    .filter((x) => tabFilter(tab)(x.event)).sort((a, b) => byStart(a.event, b.event));
  return wait(list.map((x) => ({ registration: x.registration, event: toEventJSON(x.event, u) })));
}
// TODO(TV3): api.get(`/events/${eventId}/participants`) → { event, participants }
export function getParticipants(eventId) {
  const [u, err] = needLogin(); if (err) return err;
  const e = events.find((x) => x._id === eventId); if (!e) return fail(404, 'Không tìm thấy');
  if (!isMine(e, u)) return fail(403, 'Không có quyền'); // BR-37
  const participants = registrations.filter((r) => r.event === eventId).sort((a, b) => d(a.createdAt) - d(b.createdAt)).map((r) => {
    const p = users.find((x) => x._id === r.user);
    return { _id: p._id, name: p.name, email: p.email, phone: r.phone, note: r.note, registeredAt: r.createdAt };
  });
  return wait({ event: toEventJSON(e, u), participants });
}

// ---------- Admin quản lý tài khoản (TV1) ----------
const needAdmin = () => { const [u, err] = needLogin(); return err || (u.role !== 'admin' ? fail(403, 'Không có quyền') : null); };
// TODO(TV1): api.get('/users')
export function listUsers() { return needAdmin() || wait(users.map(pub)); }
function target(id) {
  const t = users.find((u) => u._id === id);
  if (!t) return [null, fail(404, 'Không tìm thấy')];
  if (t.role === 'admin') return [null, fail(400, 'Không thể thao tác trên tài khoản admin')]; // BR-45
  return [t, null];
}
// TODO(TV1): api.patch(`/users/${id}/lock`)
export function lockUser(id) { const e = needAdmin(); if (e) return e; const [t, err] = target(id); if (err) return err; t.lockedAt = now().toISOString(); return wait(pub(t)); }
// TODO(TV1): api.patch(`/users/${id}/unlock`)
export function unlockUser(id) { const e = needAdmin(); if (e) return e; const [t, err] = target(id); if (err) return err; t.lockedAt = null; return wait(pub(t)); }
// TODO(TV1): api.delete(`/users/${id}`)
export function deleteUser(id) {
  const e = needAdmin(); if (e) return e;
  const [t, err] = target(id); if (err) return err;
  if (!t.lockedAt || now() - d(t.lockedAt) < 30 * DAY) return fail(400, 'Chỉ xoá được tài khoản đã khoá từ 30 ngày'); // BR-43
  const owned = new Set(events.filter((x) => x.createdBy === id).map((x) => x._id)); // BR-44
  for (let k = registrations.length - 1; k >= 0; k--) if (owned.has(registrations[k].event) || registrations[k].user === id) registrations.splice(k, 1);
  for (let k = events.length - 1; k >= 0; k--) if (owned.has(events[k]._id)) events.splice(k, 1);
  users.splice(users.indexOf(t), 1);
  return wait({ message: 'Đã xoá' });
}
export const mockNow = now;
// Id của dữ liệu giả ('e1', 'u2'…) không phải ObjectId 24 ký tự hex. Trang dùng để gửi thao tác về đúng nguồn đã tải sự kiện.
export const isMockId = (id) => !/^[a-f\d]{24}$/i.test(String(id));
