// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

// Ký JWT payload { id }, hết hạn 1 ngày, bằng process.env.JWT_SECRET
const jwt = require('jsonwebtoken');

function signToken(id) {
  return jwt.sign({ id: String(id) }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

// Giải mã token, đọc lại user từ DB, gắn req.user.
// Thiếu/sai/hết hạn token hoặc user không tồn tại → 401 "Vui lòng đăng nhập"
// user.lockedAt khác null → 403 "Tài khoản đã bị khoá"
function auth(req, res, next) {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: auth)' });
}

// Như auth nhưng không bắt buộc: có token hợp lệ thì gắn req.user, không có token thì cho qua (route công khai, BR-02)
// TODO(TV1): token sai/hết hạn thì coi như khách; user bị khoá thì coi như khách
function optionalAuth(req, res, next) {
  next();
}

// req.user.role !== 'admin' → 403 "Không có quyền"
function requireAdmin(req, res, next) {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: requireAdmin)' });
}

module.exports = { signToken, auth, optionalAuth, requireAdmin };
