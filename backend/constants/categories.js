// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// BR-17: danh mục cố định, khai báo một lần. Frontend lấy qua GET /api/public/categories.
const CATEGORIES = [
  { name: 'Hội thảo', color: '#3E4C7A' },
  { name: 'Workshop', color: '#74405C' },
  { name: 'Thể thao', color: '#5E6B33' },
  { name: 'Nghệ thuật', color: '#96650F' }, // đậm hơn để chữ trắng trên lịch đạt 4.5:1
  { name: 'Tình nguyện', color: '#8A5A3B' },
  { name: 'Khác', color: '#5C6470' },
];

// BR-10: nền tảng họp online
const PLATFORMS = ['Zoom', 'Google Meet', 'Microsoft Teams', 'Khác'];

module.exports = { CATEGORIES, CATEGORY_NAMES: CATEGORIES.map((c) => c.name), PLATFORMS };
