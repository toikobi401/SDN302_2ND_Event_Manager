// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md (TV3 viết hộ 15/12/2026)
// API sự kiện: tạo / sửa / xoá / đóng sớm / danh sách (BR-10…15, BR-19…28) qua API thật.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { setup, api } = require('./helpers');
const Event = require('../models/Event');
const User = require('../models/User');
const Registration = require('../models/Registration');
const { UPLOAD_DIR } = require('../middleware/upload');

setup();
let server, base;
test.before(async () => {
  await Registration.init();
  server = require('../app').listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => new Promise((r) => server.close(r)));

const H = 3600e3;
const at = (h) => new Date(Date.now() + h * H);
const iso = (h) => at(h).toISOString();
let n = 0;
async function signup(role = 'user') {
  n += 1;
  const r = await api('POST', '/auth/register', { body: { name: `Người ${n}`, email: `e${n}@x.com`, password: '123456' } });
  if (role === 'admin') await User.updateOne({ _id: r.body.user._id }, { role: 'admin' });
  return { token: r.body.token, id: r.body.user._id };
}
const body = (o = {}) => ({
  title: 'Hội thảo AI', category: 'Hội thảo', mode: 'offline', location: 'Hội trường A', capacity: 10,
  regOpenAt: iso(-1), regCloseAt: iso(24), startTime: iso(48), endTime: iso(50), ...o,
});
const makeEvent = (owner, o = {}) => Event.create({ ...body(o), createdBy: owner.id });
const put = (e, u, b) => api('PUT', `/events/${e._id}`, { token: u.token, body: b });
const msg = (r) => r.body.message;

test('tạo sự kiện: 201 theo toEventJSON, bỏ qua createdBy người dùng gửi (BR-10, BR-13)', async () => {
  const u = await signup(), other = await signup();
  const r = await api('POST', '/events', { token: u.token, body: body({ createdBy: other.id, coverImage: '/uploads/x.png' }) });
  assert.equal(r.status, 201);
  assert.equal(r.body.createdBy._id, u.id);
  assert.equal(r.body.createdBy.name, `Người ${n - 1}`);
  assert.equal(r.body.status, 'open');
  assert.equal(r.body.coverUrl, null);
  assert.equal(r.body.location, 'Hội trường A');
});

test('tạo: thiếu trường / sai thứ tự mốc / quá khứ → 400 tiếng Việt (BR-10, BR-19, BR-20)', async () => {
  const u = await signup();
  const cases = [
    [{ title: '' }, 'Vui lòng nhập tên sự kiện'],
    [{ category: 'Lạ' }, 'Danh mục không hợp lệ'],
    [{ location: '' }, 'Vui lòng nhập địa điểm'],
    [{ capacity: 0 }, 'Số chỗ tối đa phải từ 1 trở lên'],
    [{ endTime: iso(47) }, 'Thời gian kết thúc phải sau thời gian bắt đầu'],
    [{ regCloseAt: iso(49) }, 'Đăng ký phải đóng trước giờ bắt đầu sự kiện'],
    [{ regOpenAt: iso(30) }, 'Thời điểm đóng đăng ký phải sau thời điểm mở đăng ký'],
    // BR-50: Đóng ĐK trùng giờ bắt đầu, hoặc Mở ĐK trùng Đóng ĐK → 400
    [{ startTime: '2026-12-30T02:00:00.000Z', regCloseAt: '2026-12-30T02:00:00.000Z', endTime: '2026-12-30T04:00:00.000Z' }, 'Đăng ký phải đóng trước giờ bắt đầu sự kiện'],
    [{ regOpenAt: iso(24), regCloseAt: iso(24) }, 'Thời điểm đóng đăng ký phải sau thời điểm mở đăng ký'],
    [{ mode: 'online', online: { platform: 'Zoom', link: 'không phải link' } }, 'Link cuộc họp không hợp lệ'],
    [{ regOpenAt: iso(-5), regCloseAt: iso(-3), startTime: iso(-2), endTime: iso(1) }, 'Giờ bắt đầu phải ở tương lai'],
    [{ regOpenAt: iso(-5), regCloseAt: iso(-1) }, 'Thời điểm đóng đăng ký phải ở tương lai'],
  ];
  for (const [o, message] of cases) assert.deepEqual(await api('POST', '/events', { token: u.token, body: body(o) }), { status: 400, body: { message } }, message);
  assert.equal((await api('POST', '/events', { body: body() })).status, 401);
});

test('tạo online qua multipart kèm ảnh: lưu /uploads, người tạo thấy đủ link (BR-10, BR-16)', async () => {
  const u = await signup();
  const fd = new FormData();
  for (const [k, v] of Object.entries(body({ mode: 'online', location: undefined }))) if (v !== undefined) fd.append(k, String(v));
  fd.append('online[platform]', 'Zoom');
  fd.append('online[link]', 'https://zoom.us/j/1');
  fd.append('online[password]', 'abc');
  fd.append('cover', new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' }), 'a.png');
  const res = await fetch(`${base}/events`, { method: 'POST', headers: { Authorization: `Bearer ${u.token}` }, body: fd });
  const r = await res.json();
  assert.equal(res.status, 201, r.message);
  assert.match(r.coverUrl, /^\/uploads\/[\w-]+\.png$/);
  assert.deepEqual(r.online, { platform: 'Zoom', link: 'https://zoom.us/j/1', password: 'abc' });
  const file = path.join(UPLOAD_DIR, path.basename(r.coverUrl));
  assert.ok(fs.existsSync(file));
  // BR-15: xoá sự kiện thì xoá luôn ảnh bìa
  assert.equal((await api('DELETE', `/events/${r._id}`, { token: u.token })).status, 200);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(fs.existsSync(file), false);
});

test('BR-12: người khác sửa / xoá / đóng → 403; admin được; id sai → 404', async () => {
  const owner = await signup(), other = await signup(), admin = await signup('admin');
  const e = await makeEvent(owner);
  assert.deepEqual(await put(e, other, { title: 'X' }), { status: 403, body: { message: 'Không có quyền' } });
  assert.equal((await api('DELETE', `/events/${e._id}`, { token: other.token })).status, 403);
  assert.equal((await api('POST', `/events/${e._id}/close`, { token: other.token })).status, 403);
  const r = await put(e, admin, { title: 'Admin sửa' });
  assert.equal(r.status, 200);
  assert.equal(r.body.title, 'Admin sửa');
  assert.equal((await put({ _id: 'abc' }, admin, {})).status, 404);
  assert.equal((await put({ _id: '665b00000000000000000999' }, admin, {})).status, 404);
});

test('quy tắc thời gian khi sửa (BR-21, BR-22, BR-23, BR-24, BR-25, BR-26)', async () => {
  const owner = await signup();
  const e = await makeEvent(owner);
  // BR-22: sửa lùi Đóng ĐK → 400; gia hạn → 200; Đóng ĐK sau giờ bắt đầu → 400 (BR-19)
  assert.equal(msg(await put(e, owner, { regCloseAt: iso(12) })), 'Chỉ được gia hạn thời điểm đóng đăng ký; muốn đóng sớm hãy dùng nút Đóng đăng ký');
  assert.equal((await put(e, owner, { regCloseAt: iso(30) })).status, 200);
  assert.equal(msg(await put(e, owner, { regCloseAt: iso(49) })), 'Đăng ký phải đóng trước giờ bắt đầu sự kiện');
  // BR-21: đã mở thì không sửa Mở ĐK
  assert.equal(msg(await put(e, owner, { regOpenAt: iso(1) })), 'Đăng ký đã mở, không sửa được thời điểm mở');
  // BR-25: dời giờ bắt đầu sớm hơn Đóng ĐK → 400; dời hợp lệ → 200
  assert.equal(msg(await put(e, owner, { startTime: iso(20), endTime: iso(22) })), 'Đăng ký phải đóng trước giờ bắt đầu sự kiện');
  assert.equal((await put(e, owner, { startTime: iso(60), endTime: iso(62) })).status, 200);
  // BR-23 rồi BR-24: đóng sớm → closed; gia hạn sang tương lai → mở lại
  const closed = await api('POST', `/events/${e._id}/close`, { token: owner.token });
  assert.equal(closed.body.status, 'closed');
  assert.equal(msg(await api('POST', `/events/${e._id}/close`, { token: owner.token })), 'Chỉ đóng được khi đăng ký đang mở');
  assert.equal((await put(e, owner, { regCloseAt: iso(40) })).body.status, 'open');

  // BR-21 ngược lại: chưa mở thì sửa được Mở ĐK; BR-23: chưa mở thì không đóng sớm
  const later = await makeEvent(owner, { regOpenAt: iso(5) });
  assert.equal((await put(later, owner, { regOpenAt: iso(2) })).status, 200);
  assert.equal(msg(await api('POST', `/events/${later._id}/close`, { token: owner.token })), 'Chỉ đóng được khi đăng ký đang mở');

  // BR-26: đã bắt đầu thì không sửa, vẫn xoá được
  const started = await makeEvent(owner, { regOpenAt: iso(-5), regCloseAt: iso(-3), startTime: iso(-2), endTime: iso(2) });
  assert.equal(msg(await put(started, owner, { title: 'Y' })), 'Sự kiện đã bắt đầu, không sửa được nữa');
  assert.equal((await api('DELETE', `/events/${started._id}`, { token: owner.token })).status, 200);
});

test('BR-14 + BR-15: giảm số chỗ dưới số đã đăng ký → 400; giảm hợp lệ dồn ghế; xoá kèm lượt đăng ký', async () => {
  const owner = await signup(), a = await signup(), b = await signup(), c = await signup();
  const e = await makeEvent(owner, { capacity: 5 });
  for (const u of [a, b, c]) await api('POST', `/events/${e._id}/register`, { token: u.token, body: { phone: '0901234567' } });
  await api('DELETE', `/events/${e._id}/register`, { token: a.token }); // còn ghế 2, 3
  assert.equal(msg(await put(e, owner, { capacity: 1 })), 'Số chỗ không được nhỏ hơn 2 người đã đăng ký');
  const r = await put(e, owner, { capacity: 2 });
  assert.equal(r.body.status, 'full');
  assert.deepEqual((await Registration.find({ event: e._id }).distinct('seat')).sort(), [1, 2]);
  assert.equal((await api('DELETE', `/events/${e._id}`, { token: owner.token })).body.message, 'Đã xoá sự kiện');
  assert.equal(await Registration.countDocuments({ event: e._id }), 0);
});

test('sửa chuyển offline → online: bỏ địa điểm, cần link (BR-10)', async () => {
  const owner = await signup();
  const e = await makeEvent(owner);
  assert.equal(msg(await put(e, owner, { mode: 'online', online: { platform: 'Zoom' } })), 'Vui lòng nhập link cuộc họp');
  const r = await put(e, owner, { mode: 'online', online: { platform: 'Google Meet', link: 'https://meet.google.com/x' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.location, undefined);
  assert.equal(r.body.online.link, 'https://meet.google.com/x');
});

test('GET /events: tab theo giờ kết thúc, tìm tên nguyên văn, lọc người tạo, xếp theo giờ bắt đầu (BR-28, BR-39)', async () => {
  const a = await signup(), b = await signup();
  await makeEvent(a, { title: 'C++ cơ bản', startTime: iso(70), endTime: iso(72) });
  await makeEvent(a, { title: 'Bóng đá', startTime: iso(30), endTime: iso(32) });
  await makeEvent(b, { title: 'Đang diễn ra', regOpenAt: iso(-5), regCloseAt: iso(-3), startTime: iso(-2), endTime: iso(1) });
  await makeEvent(b, { title: 'Đã qua', regOpenAt: iso(-9), regCloseAt: iso(-8), startTime: iso(-6), endTime: iso(-5) });
  const titles = async (qs) => (await api('GET', `/events${qs}`, { token: a.token })).body.map((e) => e.title);
  assert.deepEqual(await titles(''), ['Đã qua', 'Đang diễn ra', 'Bóng đá', 'C++ cơ bản']);
  assert.deepEqual(await titles('?tab=upcoming'), ['Đang diễn ra', 'Bóng đá', 'C++ cơ bản']);
  assert.deepEqual(await titles('?tab=past'), ['Đã qua']);
  assert.deepEqual(await titles('?q=c%2B%2B'), ['C++ cơ bản']);
  assert.deepEqual(await titles(`?owner=${b.id}`), ['Đã qua', 'Đang diễn ra']);
  for (const bad of ['?tab=x', '?owner=abc', '?q=a&q=b']) assert.equal((await api('GET', `/events${bad}`, { token: a.token })).status, 400, bad);
  assert.equal((await api('GET', '/events')).status, 401);
});
