// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md (TV3 viết trước theo đúng chữ ký đã thống nhất, TV2 tiếp tục)
// Hình dạng sự kiện trả về cho mọi API (docs/phan-cong-nghiep-vu.md mục 1).
const { getEventStatus } = require('./eventStatus');

const idOf = (x) => (x && x._id ? String(x._id) : x ? String(x) : null);

// BR-16, BR-49: người tạo / admin thấy đủ; người đã đăng ký thấy hướng dẫn ngay,
// link / Meeting ID / mật khẩu chỉ khi sự kiện đang diễn ra; người khác chỉ biết nền tảng.
function onlineFor(online, { manager, isRegistered, status }) {
  if (!online) return undefined;
  if (manager) return { platform: online.platform, link: online.link, meetingId: online.meetingId, password: online.password, guide: online.guide };
  if (!isRegistered) return { platform: online.platform };
  const out = { platform: online.platform, guide: online.guide };
  if (status === 'ongoing') Object.assign(out, { link: online.link, meetingId: online.meetingId, password: online.password });
  return out;
}

function toEventJSON(event, { registeredCount = 0, isRegistered = false, viewer = null, now = new Date() } = {}) {
  const e = typeof event.toObject === 'function' ? event.toObject() : event;
  const status = getEventStatus(e, registeredCount, now);
  const ownerId = idOf(e.createdBy);
  const manager = !!viewer && (viewer.role === 'admin' || idOf(viewer) === ownerId);
  const out = {
    _id: e._id, title: e.title, description: e.description, category: e.category,
    startTime: e.startTime, endTime: e.endTime, regOpenAt: e.regOpenAt, regCloseAt: e.regCloseAt,
    mode: e.mode, capacity: e.capacity, registeredCount, coverUrl: e.coverImage || null,
    createdBy: e.createdBy && e.createdBy.name !== undefined ? { _id: e.createdBy._id, name: e.createdBy.name } : { _id: ownerId },
    status, isRegistered: !!isRegistered,
    // BR-52: người xem có trong ban tổ chức (không trả danh sách ban tổ chức ra ngoài)
    isOrganizer: !!viewer && (e.organizers || []).some((o) => idOf(o) === idOf(viewer)),
  };
  if (e.mode === 'offline') out.location = e.location;
  else out.online = onlineFor(e.online, { manager, isRegistered, status });
  return out;
}

module.exports = { toEventJSON };
