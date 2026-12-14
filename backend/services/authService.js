// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const { REFRESH_TOKEN_MS } = require('../constants/auth');
const { signToken, verifyToken, newRefreshToken, hashRefreshToken, validRefreshToken } = require('../utils/tokens');

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

// BR-06: dùng danh sách trường cho phép với cả document mới tạo lẫn đăng nhập.
function safeUser(user) {
  return { _id: user._id, name: user.name, email: user.email, role: user.role, lockedAt: user.lockedAt };
}

// BR-06, BR-08, BR-09: user đã được middleware đọc từ DB; chỉ trả trường hồ sơ.
function getProfile(user) {
  return { ...safeUser(user), createdAt: user.createdAt, updatedAt: user.updatedAt };
}

async function updateMe(user, data) {
  const { name } = data || {};
  if (typeof name !== 'string' || !name.trim()) fail(400, 'Vui lòng nhập tên');
  // BR-09, BR-47: chỉ đổi tên; không nhận email, role, password hoặc id từ body.
  user.set({ name: name.trim() });
  await user.save();
  return getProfile(user);
}

async function changePassword(userId, data) {
  const { currentPassword, newPassword, confirmPassword } = data || {};
  if ([currentPassword, newPassword, confirmPassword].some((value) => typeof value !== 'string' || !value)) {
    fail(400, 'Vui lòng nhập đủ thông tin');
  }
  // BR-09: kiểm tra độ dài và ô nhập lại ở backend, không tự trim mật khẩu.
  if (newPassword.length < 6) fail(400, 'Mật khẩu mới tối thiểu 6 ký tự');
  if (newPassword !== confirmPassword) fail(400, 'Mật khẩu nhập lại không khớp');

  const user = await User.findById(userId).select('+password');
  if (!user) fail(401, 'Vui lòng đăng nhập');
  if (user.lockedAt) fail(403, 'Tài khoản đã bị khoá');
  if (!await bcrypt.compare(currentPassword, user.password)) fail(400, 'Mật khẩu hiện tại không đúng');
  if (await bcrypt.compare(newPassword, user.password)) fail(400, 'Mật khẩu mới phải khác mật khẩu hiện tại');

  // BR-06, BR-09: lưu hash, dùng save() để validator chạy.
  user.set({ password: await bcrypt.hash(newPassword, 10) });
  await user.save();
}

async function createSession(user) {
  const refreshToken = newRefreshToken();
  const session = new RefreshSession({
    user: user._id, tokenHash: hashRefreshToken(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TOKEN_MS),
  });
  const token = signToken(user._id, session._id);
  await session.save();
  return { token, user: safeUser(user), refreshToken, expiresAt: session.expiresAt };
}

async function register(data) {
  const { name, email, password } = data || {};
  // BR-04, BR-06: đủ thông tin và mật khẩu tối thiểu 6 ký tự.
  if (
    typeof name !== 'string' || !name.trim() ||
    typeof email !== 'string' || !email.trim() ||
    typeof password !== 'string' || !password
  ) {
    fail(400, 'Vui lòng nhập đủ thông tin');
  }
  if (password.length < 6) {
    fail(400, 'Mật khẩu tối thiểu 6 ký tự');
  }

  // BR-04…06: role luôn là user, email chuẩn hoá, mật khẩu lưu hash.
  const user = await User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: await bcrypt.hash(password, 10),
    role: 'user',
  });

  return createSession(user);
}

async function login(data) {
  const { email, password } = data || {};
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    fail(400, 'Vui lòng nhập đủ thông tin');
  }
  // BR-05, BR-07: email không phân biệt hoa thường, sai thông tin luôn cùng lỗi.
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user || !await bcrypt.compare(password, user.password)) fail(401, 'Email hoặc mật khẩu không đúng');
  if (user.lockedAt) fail(403, 'Tài khoản đã bị khoá');
  return createSession(user);
}

async function activeUser(userId, optional = false) {
  const user = await User.findById(userId);
  if (!user || user.lockedAt) {
    // BR-08: thu hồi mọi phiên của tài khoản đã xoá/bị khoá.
    await RefreshSession.deleteMany({ user: userId });
    if (optional) return null;
    fail(user ? 403 : 401, user ? 'Tài khoản đã bị khoá' : 'Vui lòng đăng nhập');
  }
  return user;
}

async function authenticate(token, { optional = false } = {}) {
  const claims = token && verifyToken(token);
  const valid = claims && mongoose.isObjectIdOrHexString(claims.id) && mongoose.isObjectIdOrHexString(claims.sessionId);
  if (!valid) {
    if (optional) return null;
    fail(401, 'Vui lòng đăng nhập');
  }
  // BR-08, BR-42: user bị khoá vẫn trả 403 dù phiên đã được thu hồi ngay khi khoá.
  const user = await activeUser(claims.id, optional);
  if (!user) return null;
  const session = await RefreshSession.findOne({
    _id: claims.sessionId, user: claims.id, expiresAt: { $gt: new Date() },
  });
  if (!session) {
    if (optional) return null;
    fail(401, 'Vui lòng đăng nhập');
  }
  return user;
}

async function refresh(refreshToken) {
  if (!validRefreshToken(refreshToken)) fail(401, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  const tokenHash = hashRefreshToken(refreshToken);
  const session = await RefreshSession.findOne({ tokenHash, expiresAt: { $gt: new Date() } });
  if (!session) fail(401, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  const user = await activeUser(session.user);
  const nextRefreshToken = newRefreshToken();
  const token = signToken(user._id, session._id);
  // BR-08: đổi hash bằng điều kiện nguyên tử; cùng token chỉ một request thắng.
  const changed = await RefreshSession.updateOne({ _id: session._id, tokenHash, expiresAt: { $gt: new Date() } }, {
    $set: { tokenHash: hashRefreshToken(nextRefreshToken) },
  });
  if (changed.modifiedCount !== 1) fail(401, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  return { token, user: safeUser(user), refreshToken: nextRefreshToken, expiresAt: session.expiresAt };
}

async function logout(refreshToken) {
  if (validRefreshToken(refreshToken)) await RefreshSession.deleteOne({ tokenHash: hashRefreshToken(refreshToken) });
}

module.exports = { register, login, authenticate, getProfile, updateMe, changePassword, refresh, logout };
