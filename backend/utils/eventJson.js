// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
const { getEventStatus } = require('./eventStatus');

function idOf(value) {
  if (!value) return null;
  return value._id || value;
}

function sameId(a, b) {
  if (!a || !b) return false;
  return idOf(a).toString() === idOf(b).toString();
}

function onlineFor(event, options) {
  const source = event.online || {};
  const output = { platform: source.platform };
  const ownerOrAdmin = sameId(event.createdBy, options.viewer) || options.viewer?.role === 'admin';
  const isLive = options.now >= event.startTime && options.now < event.endTime;

  if (ownerOrAdmin) {
    return {
      platform: source.platform,
      link: source.link,
      meetingId: source.meetingId,
      password: source.password,
      guide: source.guide,
    };
  }
  if (options.isRegistered) {
    output.guide = source.guide;
    if (isLive) {
      output.link = source.link;
      output.meetingId = source.meetingId;
      output.password = source.password;
    }
  }
  return output;
}

function toEventJSON(event, options = {}) {
  const source = event.toObject ? event.toObject() : event;
  const now = options.now || new Date();
  const viewer = options.viewer;
  const createdBy = source.createdBy || {};
  const registeredCount = options.registeredCount || 0;

  return {
    _id: source._id,
    title: source.title,
    description: source.description,
    category: source.category,
    startTime: source.startTime,
    endTime: source.endTime,
    regOpenAt: source.regOpenAt,
    regCloseAt: source.regCloseAt,
    mode: source.mode,
    location: source.location,
    online: onlineFor(source, { viewer, isRegistered: options.isRegistered, now }),
    capacity: source.capacity,
    registeredCount,
    coverUrl: source.coverImage || null,
    createdBy: {
      _id: idOf(createdBy),
      name: createdBy.name,
    },
    status: getEventStatus(source, registeredCount, now),
    isRegistered: Boolean(options.isRegistered),
  };
}

module.exports = { toEventJSON };
