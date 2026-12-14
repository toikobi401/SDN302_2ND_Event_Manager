// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

const authService = require('../services/authService');
const { readRefreshCookie, sendSession, clearRefreshCookie } = require('../utils/authCookies');

exports.register = async (req, res) => {
  const result = await authService.register(req.body);
  return sendSession(res, 201, result);
};

exports.login = async (req, res) => {
  const result = await authService.login(req.body);
  return sendSession(res, 200, result);
};

exports.me = async (req, res) => {
  return res.json(authService.getProfile(req.user));
};

exports.refresh = async (req, res) => {
  const result = await authService.refresh(readRefreshCookie(req));
  return sendSession(res, 200, result);
};

exports.logout = async (req, res) => {
  await authService.logout(readRefreshCookie(req));
  clearRefreshCookie(res);
  return res.json({ message: 'Đã đăng xuất' });
};

// PATCH /api/auth/me { name } — BR-09
exports.updateMe = async (req, res) => {
  const profile = await authService.updateMe(req.user, req.body);
  return res.json(profile);
};

// PATCH /api/auth/password { currentPassword, newPassword, confirmPassword } — BR-09
exports.changePassword = async (req, res) => {
  await authService.changePassword(req.user._id, req.body);
  return res.json({ message: 'Đã đổi mật khẩu' });
};

