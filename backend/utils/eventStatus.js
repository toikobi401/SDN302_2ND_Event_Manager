// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md

function getEventStatus(event, registeredCount = 0, now = new Date()) {
  if (now >= event.endTime) return 'ended';
  if (now >= event.startTime) return 'ongoing';
  if (now < event.regOpenAt) return 'not_open';
  if (now >= event.regCloseAt) return 'closed';
  if (registeredCount >= event.capacity) return 'full';
  return 'open';
}

module.exports = { getEventStatus };
