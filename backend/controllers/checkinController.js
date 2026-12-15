// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Soát vé (BR-54): người tạo và ban tổ chức; admin không soát vé. Chỉ sự kiện trực tiếp có vé (BR-53).
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { normalizeCode, formatCode, ticketOpensAt } = require('../utils/tickets');

const idOf = (x) => String(x?._id || x);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };
const hm = (d) => new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });

async function loadForChecker(id, user) {
  const event = await Event.findById(id);
  if (!event) fail(404, 'Không tìm thấy');
  if (user.role === 'admin') fail(403, 'Admin không soát vé'); // BR-54
  const me = idOf(user);
  if (idOf(event.createdBy) !== me && !event.organizers.some((o) => idOf(o) === me)) fail(403, 'Chỉ người tạo và ban tổ chức được soát vé');
  if (event.mode !== 'offline') fail(400, 'Sự kiện online không có vé vào cửa');
  return event;
}
const counts = async (event) => ({
  registered: await Registration.countDocuments({ event: event._id }),
  checkedIn: await Registration.countDocuments({ event: event._id, checkedInAt: { $ne: null } }),
});
const ticketJSON = (r) => ({
  // Người soát là người tạo hoặc ban tổ chức nên được xem SĐT (BR-37)
  code: formatCode(r.ticketCode), name: r.user?.name || 'Tài khoản đã xoá', email: r.user?.email || null, phone: r.phone, seat: r.seat,
  checkedInAt: r.checkedInAt || null, checkedInBy: r.checkedInBy ? { _id: r.checkedInBy._id, name: r.checkedInBy.name } : null,
});
const findTicket = (event, code) => Registration.findOne({ event: event._id, ticketCode: normalizeCode(code) })
  .populate('user', 'name email').populate('checkedInBy', 'name');

// GET /api/events/:id/checkin — số đã đăng ký / đã vào, khung giờ soát vé
exports.summary = async (req, res) => {
  const event = await loadForChecker(req.params.id, req.user);
  res.json({ event: { _id: event._id, title: event.title, startTime: event.startTime, endTime: event.endTime, location: event.location },
    opensAt: ticketOpensAt(event), ...(await counts(event)) });
};

// GET /api/events/:id/checkin/:code — xem trước vé, không ghi gì
exports.preview = async (req, res) => {
  const event = await loadForChecker(req.params.id, req.user);
  const reg = await findTicket(event, req.params.code);
  if (!reg) fail(404, 'Vé không hợp lệ cho sự kiện này'); // không tiết lộ vé thuộc sự kiện nào
  res.json({ ticket: ticketJSON(reg), ...(await counts(event)) });
};

// POST /api/events/:id/checkin { code } — xác nhận vào cửa, mỗi vé một lần
exports.confirm = async (req, res) => {
  const event = await loadForChecker(req.params.id, req.user);
  const now = new Date();
  if (now < ticketOpensAt(event)) fail(400, `Chưa tới giờ soát vé (mở lúc ${hm(ticketOpensAt(event))})`);
  if (now >= event.endTime) fail(400, 'Sự kiện đã kết thúc');
  const code = normalizeCode(req.body?.code);
  // Ghi nguyên tử: hai người soát cùng một vé cùng lúc thì chỉ một bên thành công
  const done = await Registration.findOneAndUpdate(
    { event: event._id, ticketCode: code, checkedInAt: null },
    { $set: { checkedInAt: now, checkedInBy: req.user._id } }, { new: true },
  );
  if (!done) {
    const reg = await findTicket(event, code);
    if (!reg) fail(404, 'Vé không hợp lệ cho sự kiện này');
    fail(409, `Vé đã dùng lúc ${hm(reg.checkedInAt)}, người soát: ${reg.checkedInBy?.name || '—'}`);
  }
  const reg = await findTicket(event, code);
  res.json({ ticket: ticketJSON(reg), ...(await counts(event)) });
};
