// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

const userService = require('../services/userService');

exports.list = async (req, res) => {
  const users = await userService.list();
  res.set('Cache-Control', 'no-store');
  return res.json(users);
};

exports.lock = async (req, res) => {
  const user = await userService.lock(req.params.id);
  res.set('Cache-Control', 'no-store');
  return res.json(user);
};

exports.unlock = async (req, res) => {
  const user = await userService.unlock(req.params.id);
  res.set('Cache-Control', 'no-store');
  return res.json(user);
};

exports.remove = async (req, res) => {
  await userService.remove(req.params.id);
  res.set('Cache-Control', 'no-store');
  return res.json({ message: 'Đã xoá tài khoản' });
};

