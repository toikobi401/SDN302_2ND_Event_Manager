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

// Chủ hoặc admin: [{ _id, name, email }] theo thứ tự đăng ký; người khác → 403
exports.participants = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV2: participants)' });
};
