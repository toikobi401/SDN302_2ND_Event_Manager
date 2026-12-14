// Chủ sở hữu: TV1 — GET /api/users (BR-06, BR-08, BR-41, BR-47).
const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { setup, api } = require('./helpers');

setup();

async function createAccount(data = {}) {
  return User.create({
    name: 'Tài khoản', email: 'user@example.com', password: await bcrypt.hash('123456', 10), ...data,
  });
}

async function adminSession(data = {}) {
  const user = await createAccount({ email: 'admin@example.com', name: 'Quản trị', role: 'admin', ...data });
  const response = await api('POST', '/auth/login', { body: { email: user.email, password: '123456' } });
  assert.equal(response.status, 200);
  return { user, token: response.body.token };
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
