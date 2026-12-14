// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md

const userService = require('../services/userService');

exports.list = async (req, res) => {
  const users = await userService.list();
  res.set('Cache-Control', 'no-store');
  return res.json(users);
};

exports.lock = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: lock)' });
};

exports.unlock = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: unlock)' });
};

exports.remove = async (req, res) => {
  res.status(501).json({ message: 'Chưa cài đặt (TV1: remove)' });
};

