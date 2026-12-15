// Chủ sở hữu: TV1 — DELETE /api/users/:id (BR-08, BR-10, BR-30, BR-43…47).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const RefreshSession = require('../models/RefreshSession');
const { CATEGORY_NAMES } = require('../constants/categories');
const { UPLOAD_DIR } = require('../middleware/upload');
const { setup, api } = require('./helpers');

setup();
const DAY = 24 * 60 * 60 * 1000;
const tooSoon = { status: 400, body: { message: 'Chỉ xoá được tài khoản đã khoá từ 30 ngày' } };
const deleted = { status: 200, body: { message: 'Đã xoá tài khoản' } };

async function createAccount(data = {}) {
  return User.create({ name: 'Tài khoản', email: 'user@example.com', password: await bcrypt.hash('123456', 10), ...data });
}

async function sessionFor(user) {
  const response = await api('POST', '/auth/login', {
    body: { email: user.email, password: '123456' }, withHeaders: true,
  });
  assert.equal(response.status, 200);
  return { user, token: response.body.token, cookie: response.cookie.split(';')[0] };
}

async function adminSession() {
  return sessionFor(await createAccount({ email: 'admin@example.com', role: 'admin' }));
}

async function createEvent(user, data = {}) {
  return Event.create({
    title: 'Sự kiện', category: CATEGORY_NAMES[0], mode: 'offline', location: 'Phòng hội thảo', capacity: 10,
    regOpenAt: new Date('2026-12-01T00:00:00Z'), regCloseAt: new Date('2027-01-01T00:00:00Z'),
    startTime: new Date('2027-01-02T08:00:00Z'), endTime: new Date('2027-01-02T10:00:00Z'),
    createdBy: user._id, ...data,
  });
}

async function register(event, user) {
  return Registration.create({ event: event._id, user: user._id, phone: '0912345678' });
}

async function snapshot() {
  return Promise.all([
    User.find().select('+password').sort({ _id: 1 }).lean(),
    Event.find().sort({ _id: 1 }).lean(),
    Registration.find().sort({ _id: 1 }).lean(),
    RefreshSession.find().select('+tokenHash').sort({ _id: 1 }).lean(),
  ]);
}

// BR-44: xoá theo cả hai nhánh liên kết, giữ nguyên dữ liệu không liên quan.
test('xoá user khoá hơn 30 ngày: dọn đúng sự kiện, đăng ký và mọi phiên của user', async () => {
  const admin = await adminSession();
  const target = await createAccount();
  const first = await sessionFor(target);
  const second = await sessionFor(target);
  target.set({ lockedAt: new Date(Date.now() - 31 * DAY) });
  await target.save();
  const other = await sessionFor(await createAccount({ email: 'other@example.com' }));
  const third = await createAccount({ email: 'third@example.com' });
  const ownedPast = await createEvent(target, {
    regOpenAt: new Date('2025-01-01'), regCloseAt: new Date('2025-01-02'),
    startTime: new Date('2025-01-03'), endTime: new Date('2025-01-04'),
  });
  const ownedFuture = await createEvent(target);
  const otherEvent = await createEvent(other.user);
  const adminEvent = await createEvent(admin.user);
  await register(ownedPast, other.user);
  await register(ownedFuture, third);
  await register(otherEvent, target);
  await register(adminEvent, target);
  const keptRegistrations = [await register(adminEvent, other.user), await register(otherEvent, third)];
  const before = await snapshot();

  const response = await api('DELETE', `/users/${target._id}`, {
    token: admin.token, withHeaders: true,
    body: { id: other.user._id, createdBy: other.user._id, eventIds: [otherEvent._id], role: 'admin' },
  });
  assert.equal(response.status, deleted.status);
  assert.deepEqual(response.body, deleted.body);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const after = await snapshot();
  assert.deepEqual(after[0], before[0].filter((user) => !user._id.equals(target._id)));
  assert.deepEqual(after[1], before[1].filter((event) => !event.createdBy.equals(target._id)));
  assert.deepEqual(after[2], before[2].filter((registration) => keptRegistrations.some((kept) => kept._id.equals(registration._id))));
  assert.deepEqual(after[3], before[3].filter((session) => !session.user.equals(target._id)));
  for (const session of [first, second]) {
    assert.equal((await api('GET', '/auth/me', { token: session.token })).status, 401);
    assert.equal((await api('POST', '/auth/refresh', { cookie: session.cookie })).status, 401);
  }
  assert.equal((await api('GET', '/auth/me', { token: other.token })).status, 200);
  assert.equal((await api('GET', '/users', { token: admin.token })).status, 200);
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), {
    status: 404, body: { message: 'Không tìm thấy' },
  });
});

test('user không có sự kiện hay đăng ký vẫn xoá được khi đã khoá đủ 30 ngày', async () => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date(Date.now() - 31 * DAY) });
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), deleted);
  assert.equal(await User.findById(target._id), null);
  assert.equal(await User.countDocuments(), 1);
});

test('user không tạo sự kiện: chỉ xoá đăng ký của họ, giữ sự kiện và đăng ký người khác', async () => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date(Date.now() - 31 * DAY) });
  const other = await createAccount({ email: 'other@example.com' });
  const event = await createEvent(admin.user);
  await register(event, target);
  const kept = await register(event, other);
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), deleted);
  assert.equal(await Event.countDocuments({ _id: event._id }), 1);
  assert.equal(await Registration.countDocuments(), 1);
  assert.equal(await Registration.countDocuments({ _id: kept._id }), 1);
});

// BR-30, BR-43: không làm tròn ngày; request không thể tự khai đã khoá đủ lâu.
test('chưa khoá, khoá 29 ngày, thiếu 1 ms hoặc lockedAt tương lai đều trả 400 và không xoá gì', async (t) => {
  const admin = await adminSession();
  const participant = await createAccount({ email: 'participant@example.com' });
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  for (const [index, age] of [null, 29 * DAY, 30 * DAY - 1, -DAY].entries()) {
    const target = await createAccount({
      email: `target${index}@example.com`, lockedAt: age === null ? null : new Date(now - age),
    });
    const event = await createEvent(target);
    await register(event, participant);
    const before = await snapshot();
    assert.deepEqual(await api('DELETE', `/users/${target._id}`, {
      token: admin.token, body: { lockedAt: '2000-01-01', now: '2099-01-01', role: 'admin' },
    }), tooSoon);
    assert.deepEqual(await snapshot(), before);
  }
});

test('đúng 30 x 24 giờ theo đồng hồ server thì được xoá (BR-30, BR-43)', async (t) => {
  const admin = await adminSession();
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const target = await createAccount({ lockedAt: new Date(now - 30 * DAY) });
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), deleted);
  assert.equal(await User.findById(target._id), null);
});

test('cấm xoá chính admin và admin khác, kể cả admin bị khoá quá 30 ngày (BR-45)', async () => {
  const admin = await adminSession();
  const other = await createAccount({ email: 'admin2@example.com', role: 'admin', lockedAt: new Date(Date.now() - 60 * DAY) });
  await createEvent(other);
  const before = await snapshot();
  for (const target of [admin.user, other]) {
    assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), {
      status: 400, body: { message: 'Không thể thao tác trên tài khoản admin' },
    });
    assert.deepEqual(await snapshot(), before);
  }
});

test('user thường không được xoá tài khoản dù body tự khai role admin (BR-47)', async () => {
  const actor = await sessionFor(await createAccount());
  const target = await createAccount({ email: 'target@example.com', lockedAt: new Date(Date.now() - 31 * DAY) });
  await createEvent(target);
  const before = await snapshot();
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: actor.token, body: { role: 'admin' } }), {
    status: 403, body: { message: 'Không có quyền' },
  });
  assert.deepEqual(await snapshot(), before);
});

test('thiếu token, token rác hoặc JWT admin hết hạn bị chặn 401 trước khi xoá', async () => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date(Date.now() - 31 * DAY) });
  await createEvent(target);
  const { id, sessionId } = jwt.decode(admin.token);
  const expired = jwt.sign({ id, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  const before = await snapshot();
  for (const token of [undefined, 'abc', expired]) {
    assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token }), {
      status: 401, body: { message: 'Vui lòng đăng nhập' },
    });
    assert.deepEqual(await snapshot(), before);
  }
});

test('admin vừa bị khoá không xoá được user khác dù JWT còn hạn', async () => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date(Date.now() - 31 * DAY) });
  const event = await createEvent(target);
  admin.user.set({ lockedAt: new Date() });
  await admin.user.save();
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), {
    status: 403, body: { message: 'Tài khoản đã bị khoá' },
  });
  assert.equal(await User.countDocuments({ _id: target._id }), 1);
  assert.equal(await Event.countDocuments({ _id: event._id }), 1);
});

test('admin bị hạ quyền trong DB không được xoá bằng JWT cũ', async () => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date(Date.now() - 31 * DAY) });
  admin.user.set({ role: 'user' });
  await admin.user.save();
  const before = await snapshot();
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), {
    status: 403, body: { message: 'Không có quyền' },
  });
  assert.deepEqual(await snapshot(), before);
});

test('id sai định dạng hoặc không tồn tại trả 404, giữ nguyên dữ liệu', async () => {
  const admin = await adminSession();
  const before = await snapshot();
  for (const id of ['not-an-id', '000000000000000000000000']) {
    assert.deepEqual(await api('DELETE', `/users/${id}`, { token: admin.token }), {
      status: 404, body: { message: 'Không tìm thấy' },
    });
    assert.deepEqual(await snapshot(), before);
  }
});

test('mở khoá hoặc khoá lại không được dùng thời điểm khoá cũ để xoá (BR-42, BR-43)', async () => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date(Date.now() - 60 * DAY) });
  assert.equal((await api('PATCH', `/users/${target._id}/unlock`, { token: admin.token })).status, 200);
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), tooSoon);
  assert.equal((await api('PATCH', `/users/${target._id}/lock`, { token: admin.token })).status, 200);
  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), tooSoon);
  assert.equal(await User.countDocuments({ _id: target._id }), 1);
});

test('dọn ảnh bìa của sự kiện bị xoá, giữ ảnh người khác; ảnh thiếu không làm API lỗi (BR-10, BR-44)', async (t) => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date(Date.now() - 31 * DAY) });
  const ownedCover = `/uploads/${randomUUID()}.png`;
  const keptCover = `/uploads/${randomUUID()}.png`;
  const ownedPath = path.join(UPLOAD_DIR, path.basename(ownedCover));
  const keptPath = path.join(UPLOAD_DIR, path.basename(keptCover));
  // Fixture ảnh riêng cho test, không đụng các file có sẵn trong uploads.
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  t.after(async () => { await Promise.all([ownedPath, keptPath].map((file) => fs.rm(file, { force: true }))); });
  await fs.writeFile(ownedPath, 'ảnh của user cần xoá');
  await fs.writeFile(keptPath, 'ảnh cần giữ');
  await createEvent(target, { coverImage: ownedCover });
  await createEvent(target, { coverImage: `/uploads/${randomUUID()}.png` });
  await createEvent(target, { coverImage: null });
  const keptEvent = await createEvent(admin.user, { coverImage: keptCover });

  assert.deepEqual(await api('DELETE', `/users/${target._id}`, { token: admin.token }), deleted);
  // removeUpload dùng fs.rm bất đồng bộ; đợi tối đa 1 giây để tránh test phụ thuộc lịch I/O.
  for (let attempt = 0; attempt < 100; attempt++) {
    const exists = await fs.stat(ownedPath).then(() => true, (error) => {
      if (error.code === 'ENOENT') return false;
      throw error;
    });
    if (!exists) break;
    await delay(10);
  }
  await assert.rejects(fs.stat(ownedPath), { code: 'ENOENT' });
  assert.equal(await fs.readFile(keptPath, 'utf8'), 'ảnh cần giữ');
  assert.equal(await Event.countDocuments(), 1);
  assert.equal(await Event.countDocuments({ _id: keptEvent._id }), 1);
});
