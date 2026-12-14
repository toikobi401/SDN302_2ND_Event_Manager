// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
// Đăng ký tài khoản (BR-04…06, BR-08), API POST /api/auth/register.
const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { setup, api } = require('./helpers');

setup();

test('đăng ký tạo user thường, hash mật khẩu và trả JWT không kèm password', async () => {
  const response = await api('POST', '/auth/register', {
    body: {
      name: '  Trần An  ',
      email: ' AN@example.com ',
      password: '123456',
      role: 'admin',
    },
  });

  assert.equal(response.status, 201);
  assert.ok(response.body.token);
  assert.deepEqual(response.body.user, {
    _id: response.body.user._id,
    name: 'Trần An',
    email: 'an@example.com',
    role: 'user',
    lockedAt: null,
  });
  assert.equal(response.body.user.password, undefined);

  const claims = jwt.verify(response.body.token, process.env.JWT_SECRET);
  assert.equal(claims.id, response.body.user._id);
  assert.equal(claims.exp - claims.iat, 15 * 60);
  assert.ok(claims.sessionId);

  const savedUser = await User.findById(response.body.user._id).select('+password');
  assert.notEqual(savedUser.password, '123456');
  assert.equal(await bcrypt.compare('123456', savedUser.password), true);
});

test('thiếu name, email hoặc password → 400', async () => {
  for (const body of [
    {},
    { name: 'An', email: 'an@example.com' },
    { email: 'an@example.com', password: '123456' },
    { name: 'An', password: '123456' },
    { name: '   ', email: 'an@example.com', password: '123456' },
    { name: 'An', email: '   ', password: '123456' },
    { name: 'An', email: 'an@example.com', password: 123456 },
  ]) {
    const response = await api('POST', '/auth/register', { body });
    assert.deepEqual(response, {
      status: 400,
      body: { message: 'Vui lòng nhập đủ thông tin' },
    });
  }
});

test('mật khẩu dưới 6 ký tự → 400', async () => {
  const response = await api('POST', '/auth/register', {
    body: { name: 'An', email: 'an@example.com', password: '12345' },
  });
  assert.deepEqual(response, {
    status: 400,
    body: { message: 'Mật khẩu tối thiểu 6 ký tự' },
  });
});

test('email trùng không phân biệt hoa thường → 409', async () => {
  const first = await api('POST', '/auth/register', {
    body: { name: 'An', email: 'an@example.com', password: '123456' },
  });
  const duplicate = await api('POST', '/auth/register', {
    body: { name: 'Bình', email: 'AN@EXAMPLE.COM', password: '654321' },
  });

  assert.equal(first.status, 201);
  assert.deepEqual(duplicate, {
    status: 409,
    body: { message: 'Email đã được sử dụng' },
  });
});
