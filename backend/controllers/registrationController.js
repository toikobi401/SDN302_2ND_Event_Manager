// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Đăng ký tham gia & lịch (BR-31…38). Sự kiện trả về luôn qua toEventJSON (BR-16, BR-27, BR-49).
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { getEventStatus } = require('../utils/eventStatus');
const { toEventJSON } = require('../utils/eventJson');
const { registrationStats } = require('../utils/registrationStats');
const { issueTicket, removeTicketQr, formatCode, ticketOpensAt } = require('../utils/tickets');

const REASON = {
  not_open: 'Sự kiện chưa mở đăng ký', closed: 'Sự kiện đã đóng đăng ký', full: 'Sự kiện đã hết chỗ',
  ongoing: 'Sự kiện đã bắt đầu', ended: 'Sự kiện đã kết thúc',
};
const NOT_FOUND = { message: 'Không tìm thấy' };
const idOf = (x) => String(x?._id || x);
const isCreator = (event, user) => idOf(event.createdBy) === idOf(user);
const isOrganizer = (event, user) => (event.organizers || []).some((o) => idOf(o) === idOf(user)); // BR-52
// BR-37 (mở rộng 15/12/2026): người tạo, ban tổ chức, admin xem danh sách kèm SĐT, ghi chú
const canSeeParticipants = (event, user) => user.role === 'admin' || isCreator(event, user) || isOrganizer(event, user);
// Vé chỉ hiện cho chủ vé, và chỉ từ 1 tiếng trước giờ bắt đầu, cùng lúc mở soát vé (BR-53, BR-54): trước đó không trả mã và ảnh QR
const regJSON = (r, event) => {
  const show = !!event && new Date() >= ticketOpensAt(event);
  const opensAt = event?.startTime ? ticketOpensAt(event) : null;
  return {
    _id: r._id, event: r.event?._id || r.event, user: r.user?._id || r.user, phone: r.phone, note: r.note, createdAt: r.createdAt, updatedAt: r.updatedAt,
    hasTicket: !!r.ticketCode, ticketOpensAt: r.ticketCode ? opensAt : null, ticketCode: show ? formatCode(r.ticketCode) : null, qrPath: show ? r.qrPath || null : null, checkedInAt: r.checkedInAt || null,
  };
};

async function withStats(events, viewer) {
  const { counts, mine } = await registrationStats(events.map((e) => e._id), viewer?._id);
  const now = new Date();
  return events.map((e) => toEventJSON(e, { registeredCount: counts.get(String(e._id)) || 0, isRegistered: mine.has(String(e._id)), viewer, now }));
}

// GET /api/events/mine — sự kiện mình tạo, mình trong ban tổ chức (BR-52) và mình đã đăng ký, xếp theo giờ bắt đầu (BR-39)
exports.mine = async (req, res) => {
  const registered = await Registration.find({ user: req.user._id }).distinct('event');
  const events = await Event.find({ $or: [{ createdBy: req.user._id }, { organizers: req.user._id }, { _id: { $in: registered } }] })
    .sort({ startTime: 1 }).populate('createdBy', 'name');
  res.json(await withStats(events, req.user));
};

// POST /api/events/:id/register { phone, note } — BR-31…33, BR-36
exports.register = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json(NOT_FOUND);
  if (req.user.role === 'admin') return res.status(403).json({ message: 'Admin không đăng ký tham gia' }); // BR-03
  if (String(event.createdBy) === String(req.user._id)) return res.status(400).json({ message: 'Không thể đăng ký sự kiện của chính mình' });
  if (isOrganizer(event, req.user)) return res.status(400).json({ message: 'Thành viên ban tổ chức không đăng ký tham gia sự kiện này' }); // BR-52
  if (await Registration.exists({ event: event._id, user: req.user._id })) return res.status(409).json({ message: 'Bạn đã đăng ký sự kiện này' });
  const status = getEventStatus(event, await Registration.countDocuments({ event: event._id }));
  if (status !== 'open') return res.status(400).json({ message: REASON[status] });

  // BR-36: không dùng transaction (MongoDB đơn lẻ không hỗ trợ). Mỗi lượt giữ một ghế trống nhỏ nhất trong 1…capacity;
  // index unique { event, seat } khiến hai request cùng lấy một ghế thì chỉ một bên ghi được, bên kia thử ghế khác.
  for (let tries = 0; tries <= event.capacity; tries++) {
    const taken = new Set(await Registration.find({ event: event._id }).distinct('seat'));
    let seat = 1;
    while (taken.has(seat)) seat++;
    if (seat > event.capacity) break;
    const reg = await Registration.create({ event: event._id, user: req.user._id, seat, phone: req.body?.phone, note: req.body?.note })
      .catch((err) => { if (err.code === 11000 && err.keyPattern?.seat) return null; throw err; }); // ghế vừa bị người khác lấy
    if (reg) {
      if (event.mode === 'offline') await issueTicket(reg); // BR-53: sự kiện trực tiếp có vé
      return res.status(201).json(regJSON(reg, event));
    }
  }
  res.status(400).json({ message: REASON.full });
};

// PUT /api/events/:id/register { phone, note } — BR-34: chỉ khi đăng ký còn mở
exports.update = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json(NOT_FOUND);
  const reg = await Registration.findOne({ event: event._id, user: req.user._id });
  if (!reg) return res.status(404).json({ message: 'Bạn chưa đăng ký sự kiện này' });
  if (new Date() >= event.regCloseAt) return res.status(400).json({ message: 'Đăng ký đã đóng, không sửa được thông tin' });
  reg.set({ phone: req.body?.phone, note: req.body?.note ?? '' });
  await reg.save();
  res.json(regJSON(reg, event));
};

// DELETE /api/events/:id/register — BR-35: huỷ được trước giờ bắt đầu, trả lại chỗ
exports.unregister = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json(NOT_FOUND);
  const reg = await Registration.findOne({ event: event._id, user: req.user._id });
  if (!reg) return res.status(404).json({ message: 'Bạn chưa đăng ký sự kiện này' });
  if (new Date() >= event.startTime) return res.status(400).json({ message: 'Sự kiện đã bắt đầu, không huỷ được' });
  if (reg.checkedInAt) return res.status(400).json({ message: 'Bạn đã vào cửa, không huỷ đăng ký được nữa' }); // BR-55
  await reg.deleteOne();
  removeTicketQr(reg.qrPath); // vé hết hiệu lực (BR-53)
  res.json({ message: 'Đã huỷ đăng ký' });
};

// GET /api/registrations/mine?tab=upcoming|past — [{ registration, event }], xếp theo giờ bắt đầu (BR-28)
exports.myRegistrations = async (req, res) => {
  const { tab } = req.query;
  if (tab && !['upcoming', 'past'].includes(tab)) return res.status(400).json({ message: 'Tab không hợp lệ' });
  const now = new Date();
  const regs = (await Registration.find({ user: req.user._id }).populate({ path: 'event', populate: { path: 'createdBy', select: 'name' } }))
    .filter((r) => r.event && (!tab || (tab === 'past' ? r.event.endTime <= now : r.event.endTime > now)))
    .sort((a, b) => a.event.startTime - b.event.startTime);
  // BR-53: vé sự kiện trực tiếp; lượt cũ chưa có mã hoặc ảnh QR bị thiếu thì cấp lại lúc đọc
  for (const r of regs) if (r.event.mode === 'offline') await issueTicket(r);
  const events = await withStats(regs.map((r) => r.event), req.user);
  res.json(regs.map((r, i) => ({ registration: regJSON(r, r.event), event: events[i] })));
};

// GET /api/events/:id/participants — người tạo, ban tổ chức, admin; kèm SĐT, ghi chú, giờ vào cửa, theo thứ tự đăng ký (BR-37, BR-54)
exports.participants = async (req, res) => {
  const event = await Event.findById(req.params.id).populate('createdBy', 'name');
  if (!event) return res.status(404).json(NOT_FOUND);
  if (!canSeeParticipants(event, req.user)) return res.status(403).json({ message: 'Không có quyền' });
  const regs = await Registration.find({ event: event._id }).sort({ createdAt: 1, _id: 1 }).populate('user', 'name email').lean();
  // Tài khoản đã xoá vẫn giữ ghế, nên vẫn hiện để số người khớp với registeredCount
  const participants = regs.map((r) => ({
    _id: r.user?._id || r._id, name: r.user?.name || 'Tài khoản đã xoá', email: r.user?.email || null, phone: r.phone, note: r.note, registeredAt: r.createdAt, checkedInAt: r.checkedInAt || null,
  }));
  res.json({ event: toEventJSON(event, { registeredCount: regs.length, viewer: req.user }), participants, checkedInCount: regs.filter((r) => r.checkedInAt).length });
};
