// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md

exports.mine = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV3: mine)' });
};

exports.register = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV3: register)' });
};

exports.unregister = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV3: unregister)' });
};

// PUT /api/events/:id/register { phone, note } — BR-34
exports.update = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV3: update)' });
};

// GET /api/events/:id/participants — người tạo / admin, kèm SĐT, ghi chú (BR-37)
exports.participants = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV3: participants)' });
};

// GET /api/registrations/mine?tab=upcoming|past — [{ registration, event }]
exports.myRegistrations = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV3: myRegistrations)' });
};

