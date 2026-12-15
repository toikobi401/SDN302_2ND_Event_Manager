// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const publicService = require('../services/publicService');

// GET /api/public/categories — đọc constants/categories.js (TV2), BR-17
exports.categories = async (req, res) => {
  return res.json(publicService.categories());
};

// GET /api/public/events/open?q=&category=&mode= — chỉ status "open", xếp theo regCloseAt (BR-39)
exports.openEvents = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: openEvents)' });
};

// GET /api/public/events/:id — ẩn thông tin họp online theo BR-16
exports.eventDetail = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: eventDetail)' });
};

