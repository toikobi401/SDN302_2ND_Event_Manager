// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const { CATEGORIES } = require('../constants/categories');

// BR-17: dùng nguồn danh mục và màu duy nhất của TV2, không đọc DB.
function categories() {
  return CATEGORIES;
}

module.exports = { categories };
