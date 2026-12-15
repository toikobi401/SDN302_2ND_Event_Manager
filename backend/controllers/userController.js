// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { removeUpload } = require('../middleware/upload');

function apiError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function publicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    lockedAt: user.lockedAt,
    createdAt: user.createdAt,
  };
}

exports.list = async (req, res) => {
  const users = await User.find().sort({ createdAt: 1 });
  res.json(users.map(publicUser));
};

exports.lock = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw apiError(404, 'Không tìm thấy');
  if (user.role === 'admin') throw apiError(400, 'Không thể khoá tài khoản admin');
  user.lockedAt = new Date();
  await user.save();
  res.json(publicUser(user));
};

exports.unlock = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw apiError(404, 'Không tìm thấy');
  if (user.role === 'admin') throw apiError(400, 'Không thể mở khoá tài khoản admin');
  user.lockedAt = null;
  await user.save();
  res.json(publicUser(user));
};

exports.remove = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw apiError(404, 'Không tìm thấy');
  if (user.role === 'admin') throw apiError(400, 'Không thể xoá tài khoản admin');
  if (!user.lockedAt || Date.now() - user.lockedAt.getTime() < 30 * 24 * 60 * 60 * 1000) {
    throw apiError(400, 'Chỉ xoá được tài khoản đã khoá từ 30 ngày');
  }

  const ownedEvents = await Event.find({ createdBy: user._id }).select('_id coverImage');
  const ownedIds = ownedEvents.map((event) => event._id);
  await Registration.deleteMany({
    $or: [{ user: user._id }, { event: { $in: ownedIds } }],
  });
  ownedEvents.forEach((event) => removeUpload(event.coverImage));
  await Event.deleteMany({ _id: { $in: ownedIds } });
  await user.deleteOne();
  res.json({ message: 'Đã xoá' });
};

