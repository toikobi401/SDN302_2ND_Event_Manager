// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { removeUpload } = require('../middleware/upload');
const { removeTicketQr } = require('../utils/tickets');
const USER_FIELDS = '_id name email role lockedAt createdAt updatedAt';
const DELETE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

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
  // BR-45: không khoá, mở khoá hoặc xoá tài khoản admin, kể cả chính mình.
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

async function remove(id) {
  const user = await managedUser(id);
  // BR-30, BR-43: đủ 30 x 24 giờ theo server; không lấy lockedAt từ request.
  if (!user.lockedAt || Date.now() - user.lockedAt.getTime() < DELETE_AFTER_MS) {
    const error = new Error('Chỉ xoá được tài khoản đã khoá từ 30 ngày');
    error.status = 400;
    throw error;
  }

  const events = await Event.find({ createdBy: user._id }).select('_id coverImage').lean();
  const eventIds = events.map((event) => event._id);
  // BR-44: cả lượt đăng ký của user ở nơi khác và của người khác vào sự kiện user tạo.
  const regFilter = { $or: [{ user: user._id }, { event: { $in: eventIds } }] };
  const qrPaths = await Registration.find(regFilter).distinct('qrPath'); // BR-53: ảnh QR của các vé sắp xoá
  await Registration.deleteMany(regFilter);
  await Event.updateMany({ organizers: user._id }, { $pull: { organizers: user._id } }); // BR-52: rời mọi ban tổ chức
  await Event.deleteMany({ _id: { $in: eventIds }, createdBy: user._id });
  // BR-08: dọn mọi phiên còn sót; chỉ xoá user sau khi đã dọn dữ liệu phụ thuộc.
  await RefreshSession.deleteMany({ user: user._id });
  await user.deleteOne();
  // BR-10, BR-44: dọn ảnh bằng helper có sẵn, chỉ ảnh của các sự kiện vừa xoá.
  for (const event of events) removeUpload(event.coverImage);
  for (const qrPath of qrPaths) removeTicketQr(qrPath);
}

module.exports = { list, lock, unlock, remove };
