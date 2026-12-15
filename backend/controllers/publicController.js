// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const publicService = require('../services/publicService');

// GET /api/public/categories — đọc constants/categories.js (TV2), BR-17
exports.categories = async (req, res) => {
  return res.json(publicService.categories());
};

// GET /api/public/events/open?q=&category=&mode= — chỉ status "open", xếp theo regCloseAt (BR-39)
exports.openEvents = async (req, res) => {
  const events = await publicService.openEvents(req.query, req.user);
  // BR-08, BR-16: response phụ thuộc người xem, không dùng cache chung.
  res.set('Cache-Control', 'no-store');
  return res.json(events);
};

// GET /api/public/events/:id — ẩn thông tin họp online theo BR-16
exports.eventDetail = async (req, res) => {
  const event = await publicService.eventDetail(req.params.id, req.user);
  // BR-16, BR-49: dữ liệu thay đổi theo người xem và thời điểm, không cache response.
  res.set('Cache-Control', 'no-store');
  return res.json(event);
};

