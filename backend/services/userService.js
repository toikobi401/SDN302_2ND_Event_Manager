// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const User = require('../models/User');

// BR-41: chọn rõ các trường được trả, không kèm password hoặc dữ liệu nội bộ.
async function list() {
  return User.find()
    .select('_id name email role lockedAt createdAt updatedAt')
    .sort({ createdAt: 1, _id: 1 })
    .lean();
}

module.exports = { list };
