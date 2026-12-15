// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken } = require('../middleware/auth');

function publicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    lockedAt: user.lockedAt,
  };
}

function authResult(user) {
  return { token: signToken(user._id.toString()), user: publicUser(user) };
}

exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Vui lòng nhập đủ thông tin' });
  }
  const user = await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 10),
    role: 'user',
  });
  res.status(201).json(authResult(user));
};

exports.login = async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.toLowerCase() : '';
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password))) {
    return res.status(401).json({ message: 'Email hoặc mật khẩu không đúng' });
  }
  if (user.lockedAt) {
    return res.status(403).json({ message: 'Tài khoản đã bị khoá' });
  }
  res.json(authResult(user));
};

exports.me = async (req, res) => {
  res.json({ user: publicUser(req.user) });
};

// PATCH /api/auth/me { name } — BR-09
exports.updateMe = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: updateMe)' });
};

// PATCH /api/auth/password { currentPassword, newPassword } — BR-09
exports.changePassword = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: changePassword)' });
};

