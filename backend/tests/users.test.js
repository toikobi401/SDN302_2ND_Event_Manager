// Chủ sở hữu: TV1 — quản lý tài khoản (BR-06, BR-08, BR-41, BR-42, BR-45, BR-47).
const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const { setup, api } = require('./helpers');

setup();

async function createAccount(data = {}) {
  return User.create({
    name: 'Tài khoản', email: 'user@example.com', password: await bcrypt.hash('123456', 10), ...data,
  });
}

async function adminSession(data = {}) {
  const user = await createAccount({ email: 'admin@example.com', name: 'Quản trị', role: 'admin', ...data });
  return sessionFor(user);
}

async function sessionFor(user) {
  const response = await api('POST', '/auth/login', {
    body: { email: user.email, password: '123456' }, withHeaders: true,
  });
  assert.equal(response.status, 200);
  return { user, token: response.body.token, cookie: response.cookie.split(';')[0] };
}

const publicFields = (user) => ({
  _id: String(user._id), name: user.name, email: user.email, role: user.role,
  lockedAt: user.lockedAt?.toISOString() ?? null,
  createdAt: user.createdAt.toISOString(), updatedAt: user.updatedAt.toISOString(),
});

test('admin xem được mọi tài khoản, gồm admin và user bị khoá, không có password', async () => {
  const admin = await adminSession({ createdAt: new Date('2026-12-10T08:00:00Z') });
  const older = await createAccount({ email: 'older@example.com', createdAt: new Date('2026-12-09T08:00:00Z') });
  const locked = await createAccount({
    email: 'locked@example.com', lockedAt: new Date('2026-12-12T08:00:00Z'), createdAt: new Date('2026-12-11T08:00:00Z'),
  });
  const otherAdmin = await createAccount({ email: 'admin2@example.com', role: 'admin', createdAt: new Date('2026-12-13T08:00:00Z') });
  const response = await api('GET', '/users', { token: admin.token, withHeaders: true });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, [older, admin.user, locked, otherAdmin].map(publicFields));
  for (const user of response.body) {
    assert.equal(user.password, undefined);
    assert.equal(user.__v, undefined);
    assert.equal(user.tokenHash, undefined);
  }
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('user thường bị chặn 403 kể cả khi query tự khai role admin', async () => {
  await createAccount();
  const login = await api('POST', '/auth/login', { body: { email: 'user@example.com', password: '123456' } });
  const response = await api('GET', '/users?role=admin', { token: login.body.token });
  assert.deepEqual(response, { status: 403, body: { message: 'Không có quyền' } });
});

test('chưa đăng nhập hoặc token rác → 401, không trả danh sách', async () => {
  for (const token of [undefined, 'abc']) {
    assert.deepEqual(await api('GET', '/users', { token }), {
      status: 401, body: { message: 'Vui lòng đăng nhập' },
    });
  }
});

test('JWT của admin hết hạn → 401', async () => {
  const admin = await adminSession();
  const { id, sessionId } = jwt.decode(admin.token);
  const token = jwt.sign({ id, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  assert.equal((await api('GET', '/users', { token })).status, 401);
});

test('admin vừa bị khoá trong DB bị chặn 403 dù JWT còn hạn', async () => {
  const admin = await adminSession();
  admin.user.set({ lockedAt: new Date() });
  await admin.user.save();
  assert.deepEqual(await api('GET', '/users', { token: admin.token }), {
    status: 403, body: { message: 'Tài khoản đã bị khoá' },
  });
});

test('quyền admin bị gỡ trong DB: token cũ không còn quyền xem danh sách', async () => {
  const admin = await adminSession();
  admin.user.set({ role: 'user' });
  await admin.user.save();
  assert.deepEqual(await api('GET', '/users', { token: admin.token }), {
    status: 403, body: { message: 'Không có quyền' },
  });
});

test('admin không còn tồn tại → 401', async () => {
  const admin = await adminSession();
  await User.deleteOne({ _id: admin.user._id });
  assert.equal((await api('GET', '/users', { token: admin.token })).status, 401);
});

test('query chọn password không làm lộ hash hoặc thay đổi trường trả về', async () => {
  const admin = await adminSession();
  const response = await api('GET', '/users?select=%2Bpassword&fields=password', { token: admin.token });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, [publicFields(admin.user)]);
});

// BR-42, BR-47: chỉ đổi lockedAt theo đồng hồ server, bỏ qua mọi trường trong body.
test('admin khoá user theo giờ server, trả hồ sơ an toàn và không đổi dữ liệu khác', async () => {
  const admin = await adminSession();
  const user = await createAccount();
  const before = Date.now();
  const response = await api('PATCH', `/users/${user._id}/lock`, {
    token: admin.token, withHeaders: true,
    body: { lockedAt: '2000-01-01', role: 'admin', email: 'hacked@example.com', name: 'Đổi tên', password: 'abcdef' },
  });
  const after = Date.now();
  const stored = await User.findById(user._id).select('+password');

  assert.equal(response.status, 200);
  assert.ok(stored.lockedAt.getTime() >= before && stored.lockedAt.getTime() <= after);
  assert.deepEqual(response.body, publicFields(stored));
  assert.equal(response.headers.get('cache-control'), 'no-store');
  for (const field of ['name', 'email', 'role', 'password']) assert.equal(stored[field], user[field]);
  assert.equal(stored.createdAt.getTime(), user.createdAt.getTime());
  assert.equal(await User.countDocuments(), 2);
});

test('admin mở khoá user: lockedAt về null, bỏ qua body và trả hồ sơ an toàn', async () => {
  const admin = await adminSession();
  const user = await createAccount({ lockedAt: new Date('2026-01-01') });
  const response = await api('PATCH', `/users/${user._id}/unlock`, {
    token: admin.token, body: { lockedAt: '2030-01-01', role: 'admin', name: 'Không nhận' }, withHeaders: true,
  });
  const stored = await User.findById(user._id).select('+password');

  assert.equal(response.status, 200);
  assert.equal(stored.lockedAt, null);
  assert.deepEqual(response.body, publicFields(stored));
  assert.equal(response.headers.get('cache-control'), 'no-store');
  for (const field of ['name', 'email', 'role', 'password']) assert.equal(stored[field], user[field]);
  assert.equal((await sessionFor(stored)).user.lockedAt, null);
});

// BR-08, BR-42: thu hồi tất cả phiên của đúng user; mở khoá không hồi sinh phiên cũ.
test('khoá thu hồi mọi phiên ngay, mở khoá bắt đăng nhập lại và giữ phiên tài khoản khác', async () => {
  const admin = await adminSession();
  const user = await createAccount();
  const first = await sessionFor(user);
  const second = await sessionFor(user);
  const other = await sessionFor(await createAccount({ email: 'other@example.com' }));
  assert.equal(await RefreshSession.countDocuments({ user: user._id }), 2);

  assert.equal((await api('PATCH', `/users/${user._id}/lock`, { token: admin.token })).status, 200);
  assert.equal(await RefreshSession.countDocuments({ user: user._id }), 0);
  assert.equal(await RefreshSession.countDocuments({ user: admin.user._id }), 1);
  assert.equal(await RefreshSession.countDocuments({ user: other.user._id }), 1);
  for (const session of [first, second]) {
    assert.deepEqual(await api('GET', '/auth/me', { token: session.token }), {
      status: 403, body: { message: 'Tài khoản đã bị khoá' },
    });
    assert.equal((await api('POST', '/auth/refresh', { cookie: session.cookie })).status, 401);
  }
  assert.deepEqual(await api('POST', '/auth/login', { body: { email: user.email, password: '123456' } }), {
    status: 403, body: { message: 'Tài khoản đã bị khoá' },
  });

  assert.equal((await api('PATCH', `/users/${user._id}/unlock`, { token: admin.token })).status, 200);
  for (const session of [first, second]) {
    assert.equal((await api('GET', '/auth/me', { token: session.token })).status, 401);
    assert.equal((await api('POST', '/auth/refresh', { cookie: session.cookie })).status, 401);
  }
  const fresh = await sessionFor(user);
  assert.equal((await api('GET', '/auth/me', { token: fresh.token })).status, 200);
  assert.equal((await api('GET', '/auth/me', { token: other.token })).status, 200);
  assert.equal((await api('GET', '/users', { token: admin.token })).status, 200);
});

// BR-45: quyết định đã chốt áp dụng cả khoá/mở khoá và cả chính admin đang thao tác.
test('không được khoá hoặc mở khoá bất kỳ admin nào, kể cả chính mình và admin đang bị khoá', async () => {
  const admin = await adminSession();
  const other = await createAccount({ email: 'admin2@example.com', role: 'admin' });
  const lockedAdmin = await createAccount({ email: 'locked-admin@example.com', role: 'admin', lockedAt: new Date('2026-01-01') });
  for (const operation of ['lock', 'unlock']) {
    for (const target of [admin.user, other, lockedAdmin]) {
      assert.deepEqual(await api('PATCH', `/users/${target._id}/${operation}`, { token: admin.token }), {
        status: 400, body: { message: 'Không thể thao tác trên tài khoản admin' },
      });
      const stored = await User.findById(target._id);
      assert.deepEqual(publicFields(stored), publicFields(target));
    }
  }
  assert.equal(await RefreshSession.countDocuments({ user: admin.user._id }), 1);
});

test('user thường không được khoá hoặc mở khoá, kể cả body tự khai role admin', async () => {
  const actor = await sessionFor(await createAccount());
  const target = await createAccount({ email: 'target@example.com', lockedAt: new Date('2026-01-01') });
  for (const operation of ['lock', 'unlock']) {
    assert.deepEqual(await api('PATCH', `/users/${target._id}/${operation}`, {
      token: actor.token, body: { role: 'admin' },
    }), { status: 403, body: { message: 'Không có quyền' } });
  }
  assert.deepEqual(publicFields(await User.findById(target._id)), publicFields(target));
});

test('chưa đăng nhập, token rác hoặc JWT admin hết hạn đều bị chặn trước khi khoá/mở khoá', async () => {
  const admin = await adminSession();
  const target = await createAccount();
  const { id, sessionId } = jwt.decode(admin.token);
  const expired = jwt.sign({ id, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  for (const operation of ['lock', 'unlock']) {
    for (const token of [undefined, 'abc', expired]) {
      assert.deepEqual(await api('PATCH', `/users/${target._id}/${operation}`, { token }), {
        status: 401, body: { message: 'Vui lòng đăng nhập' },
      });
    }
  }
  assert.deepEqual(publicFields(await User.findById(target._id)), publicFields(target));
});

test('admin bị khoá trong DB không được thao tác dù JWT còn hạn và phiên vừa bị thu hồi', async () => {
  const admin = await adminSession();
  const target = await createAccount();
  admin.user.set({ lockedAt: new Date() });
  await admin.user.save();
  for (const operation of ['lock', 'unlock']) {
    assert.deepEqual(await api('PATCH', `/users/${target._id}/${operation}`, { token: admin.token }), {
      status: 403, body: { message: 'Tài khoản đã bị khoá' },
    });
  }
  assert.deepEqual(publicFields(await User.findById(target._id)), publicFields(target));
});

test('id sai định dạng hoặc user không tồn tại trả 404 cho cả khoá và mở khoá', async () => {
  const admin = await adminSession();
  for (const operation of ['lock', 'unlock']) {
    for (const id of ['not-an-id', '000000000000000000000000']) {
      assert.deepEqual(await api('PATCH', `/users/${id}/${operation}`, { token: admin.token }), {
        status: 404, body: { message: 'Không tìm thấy' },
      });
    }
  }
});

test('khoá lại user đã bị khoá cập nhật lockedAt theo giờ server (BR-42)', async () => {
  const admin = await adminSession();
  const target = await createAccount({ lockedAt: new Date('2026-01-01') });
  const before = Date.now();
  const response = await api('PATCH', `/users/${target._id}/lock`, { token: admin.token });
  assert.equal(response.status, 200);
  const lockedAt = new Date(response.body.lockedAt).getTime();
  assert.ok(lockedAt >= before && lockedAt <= Date.now());
  assert.equal((await User.findById(target._id)).lockedAt.getTime(), lockedAt);
});

test('mở khoá user đang hoạt động vẫn trả 200 và giữ lockedAt null', async () => {
  const admin = await adminSession();
  const target = await createAccount();
  const response = await api('PATCH', `/users/${target._id}/unlock`, { token: admin.token });
  assert.equal(response.status, 200);
  assert.equal(response.body.lockedAt, null);
  assert.equal((await User.findById(target._id)).lockedAt, null);
});
