// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// Ảnh bìa: route đã chạy uploadCover, nên req.body.coverImage = '/uploads/<file>' nếu có gửi ảnh → lưu vào Event.coverImage.
// Đổi ảnh / xoá sự kiện: gọi removeUpload(event.coverImage) cũ (middleware/upload.js).
// Nếu trả lỗi bằng res.status(...) thay vì throw, tự gọi removeUpload(req.body.coverImage); throw thì error handler tự xoá.
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { removeUpload } = require('../middleware/upload');
const { toEventJSON } = require('../utils/eventJson');

const ALLOWED_FIELDS = [
  'title',
  'description',
  'category',
  'startTime',
  'endTime',
  'regOpenAt',
  'regCloseAt',
  'mode',
  'location',
  'online',
  'capacity',
];

function apiError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function pick(body = {}) {
  const picked = {};
  for (const key of ALLOWED_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, key)) picked[key] = body[key];
  }

  const online = {};
  for (const key of ['platform', 'link', 'meetingId', 'password', 'guide']) {
    const flatKey = `online.${key}`;
    const bracketKey = `online[${key}]`;
    if (Object.prototype.hasOwnProperty.call(body, flatKey)) online[key] = body[flatKey];
    else if (Object.prototype.hasOwnProperty.call(body, bracketKey)) online[key] = body[bracketKey];
  }
  if (Object.prototype.hasOwnProperty.call(body, 'online')) {
    if (typeof body.online === 'string') {
      try {
        Object.assign(online, JSON.parse(body.online));
      } catch {
        throw apiError(400, 'Thông tin họp online không hợp lệ');
      }
    } else if (body.online && typeof body.online === 'object') {
      Object.assign(online, body.online);
    }
  }
  if (Object.keys(online).length) picked.online = online;

  return picked;
}

function canManage(event, user) {
  return event.createdBy.equals(user._id) || user.role === 'admin';
}

async function eventView(event, viewer, now = new Date()) {
  const [registeredCount, isRegistered] = await Promise.all([
    Registration.countDocuments({ event: event._id }),
    viewer ? Registration.exists({ event: event._id, user: viewer._id }) : false,
  ]);
  return toEventJSON(event, {
    registeredCount,
    isRegistered: Boolean(isRegistered),
    viewer,
    now,
  });
}

function validateCreateTime(body, now) {
  const startTime = new Date(body.startTime);
  const regCloseAt = new Date(body.regCloseAt);
  if (Number.isNaN(startTime.getTime()) || startTime <= now) {
    throw apiError(400, 'Thời gian bắt đầu phải sau hiện tại');
  }
  if (Number.isNaN(regCloseAt.getTime()) || regCloseAt <= now) {
    throw apiError(400, 'Thời điểm đóng đăng ký phải sau hiện tại');
  }
}

async function validateUpdate(event, picked, now) {
  if (event.startTime <= now) {
    throw apiError(400, 'Sự kiện đã bắt đầu, không sửa được');
  }

  if (picked.regOpenAt && new Date(picked.regOpenAt).getTime() !== event.regOpenAt.getTime()) {
    if (now >= event.regOpenAt) {
      throw apiError(400, 'Đăng ký đã mở, không sửa được thời điểm mở');
    }
  }

  if (picked.regCloseAt) {
    const nextClose = new Date(picked.regCloseAt);
    if (nextClose <= event.regCloseAt) {
      throw apiError(400, 'Chỉ được gia hạn thời điểm đóng đăng ký');
    }
    if (nextClose <= now) {
      throw apiError(400, 'Thời điểm đóng đăng ký mới phải sau hiện tại');
    }
  }

  if (picked.startTime && new Date(picked.startTime) <= now) {
    throw apiError(400, 'Thời gian bắt đầu mới phải sau hiện tại');
  }

  if (picked.capacity !== undefined) {
    const registeredCount = await Registration.countDocuments({ event: event._id });
    if (Number(picked.capacity) < registeredCount) {
      throw apiError(400, 'Số chỗ tối đa không được nhỏ hơn số người đã đăng ký');
    }
  }

}

exports.list = async (req, res) => {
  const now = new Date();
  const query = {};
  if (req.query.q) query.title = { $regex: req.query.q, $options: 'i' };
  if (req.query.owner) query.createdBy = req.query.owner;
  if (req.query.tab === 'upcoming') query.endTime = { $gt: now };
  if (req.query.tab === 'past') query.endTime = { $lte: now };

  const events = await Event.find(query).populate('createdBy', 'name').sort({ startTime: 1 });
  const ids = events.map((event) => event._id);
  const registrations = await Registration.find({ event: { $in: ids } })
    .select('event user')
    .lean();
  const counts = new Map();
  const mine = new Set();
  for (const registration of registrations) {
    const key = registration.event.toString();
    counts.set(key, (counts.get(key) || 0) + 1);
    if (registration.user.equals(req.user._id)) mine.add(key);
  }

  const output = events.map((event) =>
    toEventJSON(event, {
      registeredCount: counts.get(event._id.toString()) || 0,
      isRegistered: mine.has(event._id.toString()),
      viewer: req.user,
      now,
    })
  );
  res.json(output);
};

exports.getOne = async (req, res) => {
  const event = await Event.findById(req.params.id).populate('createdBy', 'name');
  if (!event) throw apiError(404, 'Không tìm thấy');
  res.json(await eventView(event, req.user));
};

exports.create = async (req, res) => {
  const now = new Date();
  const picked = pick(req.body);
  validateCreateTime(picked, now);
  if (req.file) picked.coverImage = req.body.coverImage;

  const event = await Event.create({ ...picked, createdBy: req.user._id });
  await event.populate('createdBy', 'name');
  res.status(201).json(await eventView(event, req.user, now));
};

exports.update = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw apiError(404, 'Không tìm thấy');
  if (!canManage(event, req.user)) throw apiError(403, 'Không có quyền');

  const now = new Date();
  const picked = pick(req.body);
  await validateUpdate(event, picked, now);

  const oldCover = event.coverImage;
  if (req.file) picked.coverImage = req.body.coverImage;
  event.set(picked);
  await event.save();
  await event.populate('createdBy', 'name');

  if (req.file && oldCover && oldCover !== event.coverImage) removeUpload(oldCover);
  res.json(await eventView(event, req.user, now));
};

exports.remove = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw apiError(404, 'Không tìm thấy');
  if (!canManage(event, req.user)) throw apiError(403, 'Không có quyền');

  await Registration.deleteMany({ event: event._id });
  await event.deleteOne();
  removeUpload(event.coverImage);
  res.json({ message: 'Đã xoá' });
};

// POST /api/events/:id/close — đóng đăng ký sớm: regCloseAt = now, chỉ khi đang mở (BR-23)
exports.close = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw apiError(404, 'Không tìm thấy');
  if (!canManage(event, req.user)) throw apiError(403, 'Không có quyền');

  const now = new Date();
  if (now < event.regOpenAt || now >= event.regCloseAt || now >= event.startTime) {
    throw apiError(400, 'Sự kiện không đang mở đăng ký');
  }

  event.regCloseAt = now;
  await event.save();
  await event.populate('createdBy', 'name');
  res.json(await eventView(event, req.user, now));
};
