// Chủ sở hữu: TV1 — PATCH /api/auth/me, /api/auth/password (BR-06, BR-08, BR-09, BR-47).
const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { setup, api } = require('./helpers');

setup();

const register = (email = 'lam@example.com') => api('POST', '/auth/register', {
  body: { name: 'Lâm', email, password: '123456' },
});
const passwordBody = { currentPassword: '123456', newPassword: 'abcdef', confirmPassword: 'abcdef' };
const storedUser = (session) => User.findById(session.body.user._id).select('+password');

test('đổi tên: trim khoảng trắng, trả hồ sơ và lưu tên mới trong DB', async () => {
  const session = await register();
  const response = await api('PATCH', '/auth/me', { token: session.body.token, body: { name: '  Trần Bảo Lâm  ' } });
  assert.equal(response.status, 200);
  assert.equal(response.body.name, 'Trần Bảo Lâm');
  assert.equal(response.body._id, session.body.user._id);
  assert.equal(response.body.password, undefined);
  assert.equal(response.body.__v, undefined);
  assert.ok(response.body.updatedAt);
  assert.equal((await storedUser(session)).name, 'Trần Bảo Lâm');
  assert.equal((await api('GET', '/auth/me', { token: session.body.token })).body.name, 'Trần Bảo Lâm');
});

test('đổi tên: bỏ qua email, role, password, lockedAt và id người khác', async () => {
  const session = await register();
  const other = await register('other@example.com');
  const before = await storedUser(session);
  const response = await api('PATCH', '/auth/me', {
    token: session.body.token,
    body: { name: 'Tên mới', email: 'fake@example.com', role: 'admin', password: 'abcdef', lockedAt: new Date(), _id: other.body.user._id },
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.email, 'lam@example.com');
  assert.equal(response.body.role, 'user');
  assert.equal(response.body.lockedAt, null);
  const saved = await storedUser(session);
  assert.equal(saved.password, before.password);
  assert.equal(saved.email, before.email);
  assert.equal((await storedUser(other)).name, 'Lâm');
});

test('đổi tên: thiếu, rỗng, toàn khoảng trắng hoặc sai kiểu → 400, không sửa DB', async () => {
  const session = await register();
  for (const body of [{}, { email: 'new@example.com' }, { name: '' }, { name: '   ' }, { name: null }, { name: 123 }, { name: {} }, { name: [] }]) {
    assert.deepEqual(await api('PATCH', '/auth/me', { token: session.body.token, body }), {
      status: 400, body: { message: 'Vui lòng nhập tên' },
    });
  }
  assert.equal((await storedUser(session)).name, 'Lâm');
});

test('admin cũng được đổi tên của chính mình', async () => {
  const session = await register();
  const user = await storedUser(session);
  user.set({ role: 'admin' });
  await user.save();
  const response = await api('PATCH', '/auth/me', { token: session.body.token, body: { name: 'Admin Lâm' } });
  assert.equal(response.status, 200);
  assert.equal(response.body.name, 'Admin Lâm');
  assert.equal(response.body.role, 'admin');
});

test('đổi mật khẩu: lưu hash mới, đăng nhập bằng mật khẩu cũ bị từ chối', async () => {
  const session = await register();
  const response = await api('PATCH', '/auth/password', { token: session.body.token, body: passwordBody });
  assert.deepEqual(response, { status: 200, body: { message: 'Đã đổi mật khẩu' } });
  const saved = await storedUser(session);
  assert.notEqual(saved.password, passwordBody.newPassword);
  assert.equal(await bcrypt.compare(passwordBody.newPassword, saved.password), true);
  assert.equal(await bcrypt.compare(passwordBody.currentPassword, saved.password), false);
  assert.equal(saved.email, 'lam@example.com');
  assert.equal(saved.name, 'Lâm');
  const oldLogin = await api('POST', '/auth/login', { body: { email: saved.email, password: '123456' } });
  const newLogin = await api('POST', '/auth/login', { body: { email: saved.email, password: 'abcdef' } });
  assert.equal(oldLogin.status, 401);
  assert.equal(newLogin.status, 200);
  assert.equal(newLogin.body.user.password, undefined);
});

test('đổi mật khẩu: sai mật khẩu hiện tại → 400 và không thay hash', async () => {
  const session = await register();
  const before = await storedUser(session);
  const response = await api('PATCH', '/auth/password', {
    token: session.body.token, body: { ...passwordBody, currentPassword: 'wrong-password' },
  });
  assert.deepEqual(response, { status: 400, body: { message: 'Mật khẩu hiện tại không đúng' } });
  assert.equal((await storedUser(session)).password, before.password);
});

test('đổi mật khẩu: mật khẩu mới dưới 6 ký tự → 400', async () => {
  const session = await register();
  const before = await storedUser(session);
  const response = await api('PATCH', '/auth/password', {
    token: session.body.token, body: { ...passwordBody, newPassword: 'abcde', confirmPassword: 'abcde' },
  });
  assert.deepEqual(response, { status: 400, body: { message: 'Mật khẩu mới tối thiểu 6 ký tự' } });
  assert.equal((await storedUser(session)).password, before.password);
});

test('đổi mật khẩu: mật khẩu mới giống hiện tại → 400', async () => {
  const session = await register();
  const before = await storedUser(session);
  const response = await api('PATCH', '/auth/password', {
    token: session.body.token, body: { ...passwordBody, newPassword: '123456', confirmPassword: '123456' },
  });
  assert.deepEqual(response, { status: 400, body: { message: 'Mật khẩu mới phải khác mật khẩu hiện tại' } });
  assert.equal((await storedUser(session)).password, before.password);
});

test('đổi mật khẩu: ô nhập lại không khớp → 400', async () => {
  const session = await register();
  const before = await storedUser(session);
  const response = await api('PATCH', '/auth/password', {
    token: session.body.token, body: { ...passwordBody, confirmPassword: 'different' },
  });
  assert.deepEqual(response, { status: 400, body: { message: 'Mật khẩu nhập lại không khớp' } });
  assert.equal((await storedUser(session)).password, before.password);
});

test('đổi mật khẩu: bắt buộc đủ ba trường dạng chuỗi', async () => {
  const session = await register();
  const before = await storedUser(session);
  for (const field of ['currentPassword', 'newPassword', 'confirmPassword']) {
    for (const value of [undefined, '', null, 123456, {}, []]) {
      const response = await api('PATCH', '/auth/password', {
        token: session.body.token, body: { ...passwordBody, [field]: value },
      });
      assert.deepEqual(response, { status: 400, body: { message: 'Vui lòng nhập đủ thông tin' } });
    }
  }
  assert.equal((await storedUser(session)).password, before.password);
});

test('đổi mật khẩu không tự trim khoảng trắng', async () => {
  const session = await register();
  const newPassword = '  abcdef  ';
  assert.equal((await api('PATCH', '/auth/password', {
    token: session.body.token, body: { ...passwordBody, newPassword, confirmPassword: newPassword },
  })).status, 200);
  const saved = await storedUser(session);
  assert.equal(await bcrypt.compare(newPassword, saved.password), true);
  assert.equal(await bcrypt.compare(newPassword.trim(), saved.password), false);
});

test('đổi mật khẩu chỉ tác động tài khoản từ token, không nhận id/email/role từ body', async () => {
  const session = await register();
  const other = await register('other@example.com');
  const beforeOther = await storedUser(other);
  const response = await api('PATCH', '/auth/password', {
    token: session.body.token, body: { ...passwordBody, _id: other.body.user._id, email: 'fake@example.com', role: 'admin' },
  });
  assert.equal(response.status, 200);
  const saved = await storedUser(session);
  assert.equal(saved.email, 'lam@example.com');
  assert.equal(saved.role, 'user');
  assert.equal((await storedUser(other)).password, beforeOther.password);
});

test('cả hai API PATCH cần đăng nhập, từ chối token thiếu/sai/hết hạn', async () => {
  const session = await register();
  const { id, sessionId } = jwt.decode(session.body.token);
  const expired = jwt.sign({ id, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  for (const route of ['/auth/me', '/auth/password']) {
    for (const token of [undefined, 'abc', expired]) {
      assert.equal((await api('PATCH', route, { token, body: route === '/auth/me' ? { name: 'Tên mới' } : passwordBody })).status, 401);
    }
  }
});

test('cả hai API PATCH chặn tài khoản bị khoá ngay cả khi JWT còn hạn', async () => {
  for (const [index, route] of ['/auth/me', '/auth/password'].entries()) {
    const session = await register(`locked${index}@example.com`);
    const user = await storedUser(session);
    user.set({ lockedAt: new Date() });
    await user.save();
    const response = await api('PATCH', route, { token: session.body.token, body: route === '/auth/me' ? { name: 'Tên mới' } : passwordBody });
    assert.deepEqual(response, { status: 403, body: { message: 'Tài khoản đã bị khoá' } });
  }
});
