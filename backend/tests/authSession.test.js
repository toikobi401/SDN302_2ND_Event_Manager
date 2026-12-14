// Chủ sở hữu: TV1 — BR-05, BR-07, BR-08, BR-46, BR-47.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const authService = require('../services/authService');
const { setup, api } = require('./helpers');

setup();
const credentials = { name: 'Lâm', email: 'lam@example.com', password: '123456' };
const register = () => api('POST', '/auth/register', { body: credentials, withHeaders: true });
const cookieValue = (response) => response.cookie.split(';')[0];
const login = (body = credentials) => api('POST', '/auth/login', { body, withHeaders: true });
const refresh = (cookie) => api('POST', '/auth/refresh', { cookie, withHeaders: true });

test('login chuẩn hoá email, trả user an toàn, JWT 15 phút và cookie refresh 7 ngày', async () => {
  await register();
  const response = await login({ email: ' LAM@EXAMPLE.COM ', password: '123456' });
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(response.body).sort(), ['token', 'user']);
  assert.equal(response.body.user.email, credentials.email);
  assert.equal(response.body.user.password, undefined);
  const claims = jwt.verify(response.body.token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  assert.equal(claims.id, response.body.user._id);
  assert.equal(claims.exp - claims.iat, 900);
  assert.ok(claims.sessionId);
  assert.match(response.cookie, /HttpOnly/);
  assert.match(response.cookie, /SameSite=Lax/);
  assert.match(response.cookie, /Path=\/api\/auth/);
  const maxAge = Number(/Max-Age=(\d+)/.exec(response.cookie)[1]);
  assert.ok(maxAge >= 604790 && maxAge <= 604800);
  assert.equal(response.headers.get('cache-control'), 'no-store');

  const rawToken = cookieValue(response).split('=')[1];
  const session = await RefreshSession.findById(claims.sessionId).select('+tokenHash');
  assert.notEqual(session.tokenHash, rawToken);
  assert.equal(session.tokenHash, crypto.createHash('sha256').update(rawToken).digest('hex'));
});

test('login sai mật khẩu hoặc email không tồn tại → cùng lỗi 401, không tạo phiên', async () => {
  await register();
  const before = await RefreshSession.countDocuments();
  for (const body of [
    { email: credentials.email, password: 'sai-mat-khau' },
    { email: 'missing@example.com', password: '123456' },
  ]) {
    const result = await login(body);
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { message: 'Email hoặc mật khẩu không đúng' });
    assert.equal(result.cookie, null);
  }
  assert.equal(await RefreshSession.countDocuments(), before);
});

test('login thiếu trường hoặc sai kiểu dữ liệu → 400', async () => {
  for (const body of [{}, { email: credentials.email }, { password: '123456' }, { email: {}, password: '123456' }]) {
    assert.equal((await login(body)).status, 400);
  }
});

test('login tài khoản bị khoá → 403, không cấp token', async () => {
  const created = await register();
  const user = await User.findById(created.body.user._id);
  user.lockedAt = new Date();
  await user.save();
  const response = await login();
  assert.equal(response.status, 403);
  assert.deepEqual(response.body, { message: 'Tài khoản đã bị khoá' });
  assert.equal(response.body.token, undefined);
});

test('GET me: token hợp lệ trả user không có password, user thường không vào API admin', async () => {
  const session = await register();
  const me = await api('GET', '/auth/me', { token: session.body.token });
  assert.equal(me.status, 200);
  assert.equal(me.body._id, session.body.user._id);
  assert.equal(me.body.password, undefined);
  assert.equal((await api('GET', '/users', { token: session.body.token })).status, 403);
});

test('GET me: thiếu token, token rác, sai chữ ký, sai thuật toán hoặc payload sai → 401', async () => {
  const session = await register();
  const claims = jwt.decode(session.body.token);
  const payload = { id: claims.id, sessionId: claims.sessionId };
  for (const token of [
    undefined, 'abc',
    jwt.sign(payload, 'wrong-secret'),
    jwt.sign(payload, process.env.JWT_SECRET, { algorithm: 'HS384' }),
    jwt.sign({ id: 'abc', sessionId: {} }, process.env.JWT_SECRET),
  ]) {
    assert.equal((await api('GET', '/auth/me', { token })).status, 401);
  }
});

test('access token hết hạn → refresh → request cũ dùng token mới thành công', async () => {
  const session = await register();
  const claims = jwt.decode(session.body.token);
  const expiredToken = jwt.sign({ id: claims.id, sessionId: claims.sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  assert.equal((await api('GET', '/auth/me', { token: expiredToken })).status, 401);
  const renewed = await refresh(cookieValue(session));
  assert.equal(renewed.status, 200);
  assert.notEqual(renewed.body.token, session.body.token);
  assert.equal((await api('GET', '/auth/me', { token: renewed.body.token })).status, 200);
});

test('refresh đổi cookie, từ chối token cũ và giữ nguyên hạn tối đa của phiên', async () => {
  const session = await register();
  const oldCookie = cookieValue(session);
  const before = await RefreshSession.findById(jwt.decode(session.body.token).sessionId);
  const renewed = await refresh(oldCookie);
  assert.equal(renewed.status, 200);
  assert.notEqual(cookieValue(renewed), oldCookie);
  assert.equal(renewed.body.refreshToken, undefined);
  assert.equal((await refresh(oldCookie)).status, 401);
  assert.equal((await refresh(cookieValue(renewed))).status, 200);
  const after = await RefreshSession.findById(before._id);
  assert.equal(after.expiresAt.getTime(), before.expiresAt.getTime());
});

test('hai request dùng cùng refresh token: chỉ một request thành công', async () => {
  const session = await register();
  const results = await Promise.all([refresh(cookieValue(session)), refresh(cookieValue(session))]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 401]);
});

test('refresh thiếu/sai cookie hoặc chỉ gửi token trong body → 401', async () => {
  const session = await register();
  for (const cookie of [undefined, 'refreshToken=abc', `refreshToken=${'a'.repeat(64)}`, 'other=value']) {
    assert.equal((await refresh(cookie)).status, 401);
  }
  assert.equal((await api('POST', '/auth/refresh', { body: { refreshToken: cookieValue(session).split('=')[1] } })).status, 401);
});

test('refresh hết hạn bị từ chối ngay cả khi TTL chưa dọn document', async () => {
  const session = await register();
  const stored = await RefreshSession.findById(jwt.decode(session.body.token).sessionId);
  stored.expiresAt = new Date(Date.now() - 1000);
  await stored.save();
  assert.equal((await refresh(cookieValue(session))).status, 401);
  assert.equal((await api('GET', '/auth/me', { token: session.body.token })).status, 401);
});

test('tài khoản vừa bị khoá: chặn access, thu hồi refresh; mở khoá không hồi sinh phiên', async () => {
  const session = await register();
  const user = await User.findById(session.body.user._id);
  user.lockedAt = new Date();
  await user.save();
  assert.equal((await api('GET', '/auth/me', { token: session.body.token })).status, 403);
  assert.equal(await RefreshSession.countDocuments({ user: user._id }), 0);
  user.lockedAt = null;
  await user.save();
  assert.equal((await refresh(cookieValue(session))).status, 401);
});

test('refresh kiểm tra tài khoản bị khoá dù access chưa được dùng', async () => {
  const session = await register();
  const user = await User.findById(session.body.user._id);
  user.lockedAt = new Date();
  await user.save();
  const response = await refresh(cookieValue(session));
  assert.equal(response.status, 403);
  assert.equal(response.body.token, undefined);
});

test('user bị xoá: refresh trả 401 và dọn các phiên của user', async () => {
  const session = await register();
  await User.deleteOne({ _id: session.body.user._id });
  assert.equal((await refresh(cookieValue(session))).status, 401);
  assert.equal(await RefreshSession.countDocuments(), 0);
});

test('logout thu hồi phiên hiện tại và access token, không ảnh hưởng phiên khác', async () => {
  const first = await register();
  const second = await login();
  const response = await api('POST', '/auth/logout', { cookie: cookieValue(first), withHeaders: true });
  assert.equal(response.status, 200);
  assert.match(response.cookie, /refreshToken=;/);
  assert.equal((await refresh(cookieValue(first))).status, 401);
  assert.equal((await api('GET', '/auth/me', { token: first.body.token })).status, 401);
  assert.equal((await refresh(cookieValue(second))).status, 200);
});

test('logout không có cookie vẫn trả thành công và xoá cookie', async () => {
  const response = await api('POST', '/auth/logout', { withHeaders: true });
  assert.equal(response.status, 200);
  assert.match(response.cookie, /refreshToken=;/);
});

test('request auth từ Origin khác bị từ chối, CORS cho phép credentials với frontend', async () => {
  for (const route of ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']) {
    const response = await api('POST', route, { body: credentials, headers: { Origin: 'https://other.example' } });
    assert.equal(response.status, 403);
  }
  const response = await api('POST', '/auth/register', {
    body: credentials, headers: { Origin: 'http://localhost:3000' }, withHeaders: true,
  });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
});

test('cookie refresh có Secure ở production', async () => {
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.match((await register()).cookie, /; Secure/);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('optional auth coi token rác/hết hạn là khách, token hợp lệ vẫn nhận đúng user', async () => {
  assert.equal(await authService.authenticate('abc', { optional: true }), null);
  const session = await register();
  const user = await authService.authenticate(session.body.token, { optional: true });
  assert.equal(String(user._id), session.body.user._id);
});
