// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

// Ký JWT payload { id }, hết hạn 1 ngày, bằng process.env.JWT_SECRET
function signToken(id) {
  throw new Error('TODO(TV1): signToken');
}

// Giải mã token, đọc lại user từ DB, gắn req.user.
// Thiếu/sai/hết hạn token hoặc user không tồn tại → 401 "Vui lòng đăng nhập"
// user.lockedAt khác null → 403 "Tài khoản đã bị khoá"
function auth(req, res, next) {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: auth)' });
}

// req.user.role !== 'admin' → 403 "Không có quyền"
function requireAdmin(req, res, next) {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: requireAdmin)' });
}

module.exports = { signToken, auth, requireAdmin };
