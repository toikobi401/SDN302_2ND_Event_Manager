// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken } = require('../middleware/auth');

async function register(data) {
  const { name, email, password } = data || {};
  // BR-04, BR-06: đủ thông tin và mật khẩu tối thiểu 6 ký tự.
  if (
    typeof name !== 'string' || !name.trim() ||
    typeof email !== 'string' || !email.trim() ||
    typeof password !== 'string' || !password
  ) {
    const error = new Error('Vui lòng nhập đủ thông tin');
    error.status = 400;
    throw error;
  }
  if (password.length < 6) {
    const error = new Error('Mật khẩu tối thiểu 6 ký tự');
    error.status = 400;
    throw error;
  }

  // BR-04…06: role luôn là user, email chuẩn hoá, mật khẩu lưu hash.
  const user = await User.create({
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: await bcrypt.hash(password, 10),
    role: 'user',
  });

  // BR-06: chỉ trả các trường an toàn, không trả mật khẩu vừa tạo.
  const safeUser = {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    lockedAt: user.lockedAt,
  };
  return { token: signToken(user._id), user: safeUser };
}

module.exports = { register };
