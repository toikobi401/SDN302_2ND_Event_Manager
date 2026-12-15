// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Ban tổ chức sự kiện (BR-52): chỉ người tạo thêm/bớt; admin không can thiệp nhân sự nội bộ.
const Event = require('../models/Event');
const User = require('../models/User');
const Registration = require('../models/Registration');

const idOf = (x) => String(x?._id || x);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };

async function loadEvent(id) {
  const event = await Event.findById(id).populate('organizers', 'name email');
  if (!event) fail(404, 'Không tìm thấy');
  return event;
}
const list = (event) => event.organizers.map((u) => ({ _id: u._id, name: u.name, email: u.email }));
const onlyCreator = (event, user) => { if (idOf(event.createdBy) !== idOf(user)) fail(403, 'Chỉ người tạo sự kiện được thêm, bớt ban tổ chức'); };

// GET /api/events/:id/organizers — người tạo, thành viên ban tổ chức, admin (xem)
exports.list = async (req, res) => {
  const event = await loadEvent(req.params.id);
  const me = idOf(req.user);
  if (req.user.role !== 'admin' && idOf(event.createdBy) !== me && !event.organizers.some((u) => idOf(u) === me)) fail(403, 'Không có quyền');
  res.json(list(event));
};

// POST /api/events/:id/organizers { email }
exports.add = async (req, res) => {
  const event = await loadEvent(req.params.id);
  onlyCreator(event, req.user);
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) fail(400, 'Vui lòng nhập email');
  const user = await User.findOne({ email });
  if (!user) fail(404, 'Không tìm thấy tài khoản với email này');
  if (idOf(user) === idOf(event.createdBy)) fail(400, 'Bạn là người tạo sự kiện, không cần thêm vào ban tổ chức');
  if (user.role === 'admin') fail(400, 'Không thêm tài khoản admin vào ban tổ chức');
  if (user.lockedAt) fail(400, 'Tài khoản này đang bị khoá');
  if (event.organizers.some((u) => idOf(u) === idOf(user))) fail(409, 'Người này đã ở trong ban tổ chức');
  if (await Registration.exists({ event: event._id, user: user._id })) fail(400, 'Người này đã đăng ký tham gia sự kiện; cần huỷ đăng ký trước khi vào ban tổ chức');
  await Event.updateOne({ _id: event._id }, { $addToSet: { organizers: user._id } });
  res.status(201).json(list(await loadEvent(event._id)));
};

// DELETE /api/events/:id/organizers/:userId
exports.remove = async (req, res) => {
  const event = await loadEvent(req.params.id);
  onlyCreator(event, req.user);
  if (!event.organizers.some((u) => idOf(u) === req.params.userId)) fail(404, 'Người này không ở trong ban tổ chức');
  await Event.updateOne({ _id: event._id }, { $pull: { organizers: req.params.userId } });
  res.json(list(await loadEvent(event._id)));
};
