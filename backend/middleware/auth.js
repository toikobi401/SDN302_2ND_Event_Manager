// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

const { signToken } = require('../utils/tokens');
const authService = require('../services/authService');
const { FRONTEND_ORIGIN } = require('../constants/auth');

const bearerToken = (req) => /^Bearer (\S+)$/i.exec(req.get('Authorization') || '')?.[1];

// Giải mã token, đọc lại user từ DB, gắn req.user.
// Thiếu/sai/hết hạn token hoặc user không tồn tại → 401 "Vui lòng đăng nhập"
// user.lockedAt khác null → 403 "Tài khoản đã bị khoá"
async function auth(req, res, next) {
  req.user = await authService.authenticate(bearerToken(req));
  next();
}

// Như auth nhưng không bắt buộc: có token hợp lệ thì gắn req.user, không có token thì cho qua (route công khai, BR-02)
async function optionalAuth(req, res, next) {
  req.user = await authService.authenticate(bearerToken(req), { optional: true });
  next();
}

// req.user.role !== 'admin' → 403 "Không có quyền"
function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Không có quyền' });
  next();
}

// BR-08: chặn request auth từ website khác; Thunder không gửi Origin vẫn dùng được.
function trustedOrigin(req, res, next) {
  const origin = req.get('Origin');
  if ((origin && origin !== FRONTEND_ORIGIN) || req.get('Sec-Fetch-Site') === 'cross-site') {
    return res.status(403).json({ message: 'Nguồn yêu cầu không được phép' });
  }
  next();
}

module.exports = { signToken, auth, optionalAuth, requireAdmin, trustedOrigin };
