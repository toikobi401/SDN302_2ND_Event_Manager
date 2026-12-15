// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Ký JWT payload { id }, hết hạn 1 ngày, bằng process.env.JWT_SECRET
function signToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

// Giải mã token, đọc lại user từ DB, gắn req.user.
// Thiếu/sai/hết hạn token hoặc user không tồn tại → 401 "Vui lòng đăng nhập"
// user.lockedAt khác null → 403 "Tài khoản đã bị khoá"
function auth(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Vui lòng đăng nhập' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Vui lòng đăng nhập' });
  }

  User.findById(payload.id)
    .then((user) => {
      if (!user) return res.status(401).json({ message: 'Vui lòng đăng nhập' });
      if (user.lockedAt) return res.status(403).json({ message: 'Tài khoản đã bị khoá' });
      req.user = user;
      next();
    })
    .catch(next);
}

// Như auth nhưng không bắt buộc: có token hợp lệ thì gắn req.user, không có token thì cho qua (route công khai, BR-02)
// TODO(TV1): token sai/hết hạn thì coi như khách; user bị khoá thì coi như khách
function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    User.findById(payload.id)
      .then((user) => {
        if (user && !user.lockedAt) req.user = user;
        next();
      })
      .catch(next);
  } catch {
    next();
  }
}

// req.user.role !== 'admin' → 403 "Không có quyền"
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Không có quyền' });
  }
  next();
}

module.exports = { signToken, auth, optionalAuth, requireAdmin };
