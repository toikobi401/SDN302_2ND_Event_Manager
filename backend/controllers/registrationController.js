// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { toEventJSON } = require('../utils/eventJson');

exports.mine = async (req, res) => {
  const now = new Date();
  const events = await Event.find({
    $or: [{ createdBy: req.user._id }, { _id: { $in: await Registration.distinct('event', { user: req.user._id }) } }],
  })
    .populate('createdBy', 'name')
    .sort({ startTime: 1 });

  const registrations = await Registration.find({ event: { $in: events.map((event) => event._id) } })
    .select('event user')
    .lean();
  const counts = new Map();
  const mine = new Set();
  for (const registration of registrations) {
    const key = registration.event.toString();
    counts.set(key, (counts.get(key) || 0) + 1);
    if (registration.user.equals(req.user._id)) mine.add(key);
  }

  res.json(events.map((event) =>
    toEventJSON(event, {
      registeredCount: counts.get(event._id.toString()) || 0,
      isRegistered: mine.has(event._id.toString()),
      viewer: req.user,
      now,
    })
  ));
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

