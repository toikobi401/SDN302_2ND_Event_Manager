// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

const authService = require('../services/authService');

exports.register = async (req, res) => {
  const result = await authService.register(req.body);
  return res.status(201).json(result);
};

exports.login = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: login)' });
};

exports.me = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: me)' });
};

// PATCH /api/auth/me { name } — BR-09
exports.updateMe = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: updateMe)' });
};

// PATCH /api/auth/password { currentPassword, newPassword } — BR-09
exports.changePassword = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: changePassword)' });
};

