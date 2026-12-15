// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const { CATEGORIES } = require('../constants/categories');
const Event = require('../models/Event');
const { registrationStats } = require('../utils/registrationStats');
const { toEventJSON } = require('../utils/eventJson');

// BR-17: dùng nguồn danh mục và màu duy nhất của TV2, không đọc DB.
function categories() {
  return CATEGORIES;
}

async function openEvents(query = {}, viewer = null) {
  const filters = {};
  for (const field of ['q', 'category', 'mode']) {
    const value = query[field];
    if (value !== undefined && typeof value !== 'string') {
      const error = new Error('Bộ lọc không hợp lệ');
      error.status = 400;
      throw error;
    }
    filters[field] = value?.trim() || '';
  }

  // BR-27, BR-29, BR-39: dùng cùng một mốc giờ server cho truy vấn và JSON trả về.
  const now = new Date();
  const filter = {
    regOpenAt: { $lte: now }, regCloseAt: { $gt: now },
    startTime: { $gt: now }, endTime: { $gt: now },
  };
  if (filters.q) {
    // BR-39: tìm chuỗi con theo tên, không cho ký tự regex đổi nghĩa tìm kiếm.
    filter.title = { $regex: filters.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  }
  if (filters.category) filter.category = filters.category;
  if (filters.mode) filter.mode = filters.mode;

  const events = await Event.find(filter).sort({ regCloseAt: 1, _id: 1 }).populate('createdBy', 'name').lean();
  if (!events.length) return [];
  const { counts, mine } = await registrationStats(events.map((event) => event._id), viewer?._id);
  // BR-16, BR-39, BR-49: lọc thông tin theo người xem và bỏ các sự kiện đã hết chỗ.
  return events.map((event) => toEventJSON(event, {
    registeredCount: counts.get(String(event._id)) || 0,
    isRegistered: mine.has(String(event._id)), viewer, now,
  })).filter((event) => event.status === 'open');
}

async function eventDetail(id, viewer = null) {
  const now = new Date();
  const event = await Event.findById(id).populate('createdBy', 'name').lean();
  // BR-18: id sai định dạng rơi xuống CastError; id không tồn tại cũng trả 404.
  if (!event) {
    const error = new Error('Không tìm thấy');
    error.status = 404;
    throw error;
  }
  const { counts, mine } = await registrationStats([event._id], viewer?._id);
  // BR-02, BR-16, BR-27, BR-49: xem mọi trạng thái, thông tin online theo quyền và giờ server.
  return toEventJSON(event, {
    registeredCount: counts.get(String(event._id)) || 0,
    isRegistered: mine.has(String(event._id)), viewer, now,
  });
}

module.exports = { categories, openEvents, eventDetail };
