// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md (TV3 viết hộ 15/12/2026 theo bảng API của TV2)
// Lỗi đều throw kèm status → error handler trả { message } và tự xoá ảnh vừa upload (req.file).
const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { removeUpload } = require('../middleware/upload');
const { removeEventQrs } = require('../utils/tickets');
const { getEventStatus } = require('../utils/eventStatus');
const { toEventJSON } = require('../utils/eventJson');
const { registrationStats } = require('../utils/registrationStats');

const FIELDS = ['title', 'description', 'category', 'startTime', 'endTime', 'regOpenAt', 'regCloseAt', 'mode', 'location', 'capacity'];
const ONLINE = ['platform', 'link', 'meetingId', 'password', 'guide'];

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  throw err;
}

// BR-13: chỉ nhận các trường ở BR-10. Ảnh bìa chỉ lấy từ file vừa upload, không từ chữ người dùng gửi.
// Multipart gửi thông tin online dạng online[link]… → multer dựng sẵn object.
function pick(body = {}, file) {
  const out = {};
  for (const k of FIELDS) if (body[k] !== undefined) out[k] = body[k];
  if (body.online && typeof body.online === 'object') {
    out.online = {};
    for (const k of ONLINE) if (body.online[k] !== undefined) out.online[k] = body.online[k];
  }
  if (out.mode === 'offline') out.online = undefined;
  if (out.mode === 'online') out.location = undefined;
  if (file) out.coverImage = '/uploads/' + file.filename;
  return out;
}

async function findManaged(id, user) {
  const event = await Event.findById(id);
  if (!event) fail(404, 'Không tìm thấy'); // BR-18
  if (user.role !== 'admin' && String(event.createdBy) !== String(user._id)) fail(403, 'Không có quyền'); // BR-12
  return event;
}

async function eventJSON(event, viewer, now = new Date()) {
  await event.populate('createdBy', 'name');
  const { counts, mine } = await registrationStats([event._id], viewer._id);
  return toEventJSON(event, { registeredCount: counts.get(String(event._id)) || 0, isRegistered: mine.has(String(event._id)), viewer, now });
}

// GET /api/events?tab=upcoming|past&q=&owner= — mọi sự kiện, xếp theo giờ bắt đầu (BR-28, BR-39)
exports.list = async (req, res) => {
  const { tab = '', q = '', owner = '' } = req.query;
  if ([tab, q, owner].some((v) => typeof v !== 'string') || !['', 'upcoming', 'past'].includes(tab) || (owner && !mongoose.isValidObjectId(owner))) {
    fail(400, 'Bộ lọc không hợp lệ');
  }
  const now = new Date();
  const filter = {};
  if (tab) filter.endTime = tab === 'past' ? { $lte: now } : { $gt: now }; // BR-28: theo giờ kết thúc
  if (q.trim()) filter.title = { $regex: q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (owner) filter.createdBy = owner;
  const events = await Event.find(filter).sort({ startTime: 1, _id: 1 }).populate('createdBy', 'name').lean();
  const { counts, mine } = await registrationStats(events.map((e) => e._id), req.user._id);
  res.json(events.map((e) => toEventJSON(e, {
    registeredCount: counts.get(String(e._id)) || 0, isRegistered: mine.has(String(e._id)), viewer: req.user, now,
  })));
};

// POST /api/events (multipart, ảnh ở trường "cover") — BR-10, BR-19, BR-20
exports.create = async (req, res) => {
  const event = new Event({ ...pick(req.body, req.file), createdBy: req.user._id });
  await event.validate(); // thiếu trường / sai thứ tự mốc (BR-10, BR-19) → 400
  const now = new Date();
  if (event.startTime <= now) fail(400, 'Giờ bắt đầu phải ở tương lai'); // BR-20
  if (event.regCloseAt <= now) fail(400, 'Thời điểm đóng đăng ký phải ở tương lai');
  await event.save();
  res.status(201).json(await eventJSON(event, req.user, now));
};

// PUT /api/events/:id (multipart) — BR-13, BR-14, BR-21, BR-22, BR-25, BR-26
exports.update = async (req, res) => {
  const event = await findManaged(req.params.id, req.user);
  const now = new Date();
  if (now >= event.startTime) fail(400, 'Sự kiện đã bắt đầu, không sửa được nữa'); // BR-26
  const old = { regOpenAt: event.regOpenAt, regCloseAt: event.regCloseAt, coverImage: event.coverImage };

  event.set(pick(req.body, req.file));
  await event.validate();
  if (+event.regOpenAt !== +old.regOpenAt && now >= old.regOpenAt) fail(400, 'Đăng ký đã mở, không sửa được thời điểm mở'); // BR-21
  if (event.regCloseAt < old.regCloseAt) fail(400, 'Chỉ được gia hạn thời điểm đóng đăng ký; muốn đóng sớm hãy dùng nút Đóng đăng ký'); // BR-22
  if (+event.regCloseAt !== +old.regCloseAt && event.regCloseAt <= now) fail(400, 'Mốc gia hạn phải ở tương lai'); // BR-22, BR-24
  if (event.startTime <= now) fail(400, 'Giờ bắt đầu mới phải ở tương lai'); // BR-25
  const count = await Registration.countDocuments({ event: event._id });
  if (event.capacity < count) fail(400, `Số chỗ không được nhỏ hơn ${count} người đã đăng ký`); // BR-14

  await event.save();
  if (req.file && old.coverImage) removeUpload(old.coverImage);
  // BR-36: giảm số chỗ thì dồn các ghế > capacity về ghế trống, để index { event, seat } vẫn chặn vượt chỗ
  const high = await Registration.find({ event: event._id, seat: { $gt: event.capacity } });
  if (high.length) {
    const taken = new Set(await Registration.find({ event: event._id, seat: { $lte: event.capacity } }).distinct('seat'));
    let seat = 1;
    for (const r of high) {
      while (taken.has(seat)) seat++;
      taken.add(seat);
      r.seat = seat;
      await r.save();
    }
  }
  res.json(await eventJSON(event, req.user, now));
};

// DELETE /api/events/:id — BR-15: xoá kèm mọi lượt đăng ký và ảnh bìa
exports.remove = async (req, res) => {
  const event = await findManaged(req.params.id, req.user);
  await Registration.deleteMany({ event: event._id });
  await event.deleteOne();
  removeUpload(event.coverImage);
  removeEventQrs(event._id); // ảnh QR vé của sự kiện (BR-53)
  res.json({ message: 'Đã xoá sự kiện' });
};

// POST /api/events/:id/close — BR-23: đóng sớm, regCloseAt = now, chỉ khi đăng ký đang mở (kể cả đã hết chỗ)
exports.close = async (req, res) => {
  const event = await findManaged(req.params.id, req.user);
  const now = new Date();
  const status = getEventStatus(event, await Registration.countDocuments({ event: event._id }), now);
  if (!['open', 'full'].includes(status)) fail(400, 'Chỉ đóng được khi đăng ký đang mở');
  event.regCloseAt = now;
  await event.save();
  res.json(await eventJSON(event, req.user, now));
};
