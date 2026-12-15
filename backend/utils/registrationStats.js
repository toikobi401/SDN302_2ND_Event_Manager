// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Đếm lượt đăng ký của nhiều sự kiện trong một truy vấn, và những sự kiện userId đã đăng ký.
const mongoose = require('mongoose');
const Registration = require('../models/Registration');

async function registrationStats(eventIds, userId) {
  const ids = eventIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const [counts, mine] = await Promise.all([
    Registration.aggregate([{ $match: { event: { $in: ids } } }, { $group: { _id: '$event', n: { $sum: 1 } } }]),
    userId ? Registration.find({ event: { $in: ids }, user: userId }).select('event').lean() : [],
  ]);
  return {
    counts: new Map(counts.map((c) => [String(c._id), c.n])),
    mine: new Set(mine.map((r) => String(r.event))),
  };
}

module.exports = { registrationStats };
