// Chủ sở hữu: TV1 — GET /api/auth/me, BR-06, BR-08, BR-09, BR-47.
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { setup, api } = require('./helpers');

setup();

const register = (email = 'lam@example.com', name = 'Trần Bảo Lâm') => api('POST', '/auth/register', {
  body: { name, email, password: '123456' },
});

test('me trả đúng các trường hồ sơ từ User, không lộ password hoặc dữ liệu nội bộ', async () => {
  const session = await register();
  const saved = await User.findById(session.body.user._id).select('+password');
  const response = await api('GET', '/auth/me', { token: session.body.token, withHeaders: true });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    _id: String(saved._id),
    name: saved.name,
    email: saved.email,
    role: saved.role,
    lockedAt: null,
    createdAt: saved.createdAt.toISOString(),
    updatedAt: saved.updatedAt.toISOString(),
  });
  assert.equal(response.body.password, undefined);
  assert.equal(response.body.__v, undefined);
  assert.equal(response.body.tokenHash, undefined);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('me dùng danh tính từ token, bỏ qua id của người khác trong query', async () => {
  const own = await register();
  const other = await register('other@example.com', 'Người khác');
  const response = await api('GET', `/auth/me?id=${other.body.user._id}&userId=${other.body.user._id}`, {
    token: own.body.token,
  });
  assert.equal(response.status, 200);
  assert.equal(response.body._id, own.body.user._id);
  assert.equal(response.body.email, 'lam@example.com');
});

test('me đọc thông tin mới nhất từ DB, dùng được với cả user và admin', async () => {
  const session = await register();
  const user = await User.findById(session.body.user._id);
  user.set({ name: 'Lâm đã cập nhật', role: 'admin' });
  await user.save();

  const response = await api('GET', '/auth/me', { token: session.body.token });
  assert.equal(response.status, 200);
  assert.equal(response.body.name, 'Lâm đã cập nhật');
  assert.equal(response.body.role, 'admin');
  assert.equal(response.body.updatedAt, user.updatedAt.toISOString());
});

test('me chưa đăng nhập hoặc token rác → 401, không trả thông tin hồ sơ', async () => {
  for (const token of [undefined, 'abc']) {
    const response = await api('GET', '/auth/me', { token });
    assert.deepEqual(response, { status: 401, body: { message: 'Vui lòng đăng nhập' } });
  }
});

test('me access token hết hạn → 401', async () => {
  const session = await register();
  const { id, sessionId } = jwt.decode(session.body.token);
  const expired = jwt.sign({ id, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  assert.equal((await api('GET', '/auth/me', { token: expired })).status, 401);
});

test('me tài khoản vừa bị khoá → 403 dù token còn hạn', async () => {
  const session = await register();
  const user = await User.findById(session.body.user._id);
  user.set({ lockedAt: new Date() });
  await user.save();
  const response = await api('GET', '/auth/me', { token: session.body.token });
  assert.deepEqual(response, { status: 403, body: { message: 'Tài khoản đã bị khoá' } });
});

test('me tài khoản đã bị xoá → 401', async () => {
  const session = await register();
  await User.deleteOne({ _id: session.body.user._id });
  const response = await api('GET', '/auth/me', { token: session.body.token });
  assert.deepEqual(response, { status: 401, body: { message: 'Vui lòng đăng nhập' } });
});
