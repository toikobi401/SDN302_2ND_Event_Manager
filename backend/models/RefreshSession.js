// Chủ sở hữu: TV1 — BR-08: mỗi lần đăng nhập tạo một phiên riêng.
const mongoose = require('mongoose');

const refreshSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true },
}, { timestamps: true });

// TTL chỉ dọn dữ liệu; service vẫn tự kiểm tra expiresAt ở mỗi request.
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('RefreshSession', refreshSessionSchema);
