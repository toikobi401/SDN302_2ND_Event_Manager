// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const USER_FIELDS = '_id name email role lockedAt createdAt updatedAt';

// BR-41: chọn rõ các trường được trả, không kèm password hoặc dữ liệu nội bộ.
async function list() {
  return User.find()
    .select(USER_FIELDS)
    .sort({ createdAt: 1, _id: 1 })
    .lean();
}

async function managedUser(id) {
  const user = await User.findById(id).select(USER_FIELDS);
  if (!user) {
    const error = new Error('Không tìm thấy');
    error.status = 404;
    throw error;
  }
  // BR-45: không khoá hoặc mở khoá tài khoản admin, kể cả chính mình.
  if (user.role === 'admin') {
    const error = new Error('Không thể thao tác trên tài khoản admin');
    error.status = 400;
    throw error;
  }
  return user;
}

async function lock(id) {
  const user = await managedUser(id);
  // BR-42: chỉ nhận id từ route; lockedAt luôn lấy giờ server, không đọc body.
  user.set({ lockedAt: new Date() });
  await user.save();
  // BR-08: thu hồi mọi phiên ngay khi khoá, không chờ user gửi request tiếp.
  await RefreshSession.deleteMany({ user: user._id });
  return user;
}

async function unlock(id) {
  const user = await managedUser(id);
  user.set({ lockedAt: null });
  await user.save();
  return user;
}

module.exports = { list, lock, unlock };
