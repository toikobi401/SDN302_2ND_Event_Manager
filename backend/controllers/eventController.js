// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md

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

