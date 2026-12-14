// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// Ảnh bìa: route đã chạy uploadCover, nên req.body.coverImage = '/uploads/<file>' nếu có gửi ảnh → lưu vào Event.coverImage.
// Đổi ảnh / xoá sự kiện: gọi removeUpload(event.coverImage) cũ (middleware/upload.js).
// Nếu trả lỗi bằng res.status(...) thay vì throw, tự gọi removeUpload(req.body.coverImage); throw thì error handler tự xoá.

exports.list = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV2: list)' });
};

exports.create = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV2: create)' });
};

exports.update = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV2: update)' });
};

exports.remove = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV2: remove)' });
};

// POST /api/events/:id/close — đóng đăng ký sớm: regCloseAt = now, chỉ khi đang mở (BR-23)
exports.close = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV2: close)' });
};

