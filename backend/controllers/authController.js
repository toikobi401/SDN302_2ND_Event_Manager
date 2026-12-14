// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

exports.register = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: register)' });
};

exports.login = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: login)' });
};

exports.me = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: me)' });
};

// PATCH /api/auth/me { name } — BR-09
exports.updateMe = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: updateMe)' });
};

// PATCH /api/auth/password { currentPassword, newPassword } — BR-09
exports.changePassword = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: changePassword)' });
};

