// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md (TV3 viết trước theo đúng chữ ký đã thống nhất, TV2 tiếp tục)
// BR-27: trạng thái tính ra, không lưu. Xét theo thứ tự, gặp điều kiện đúng đầu tiên thì dừng.
function getEventStatus(event, registeredCount = 0, now = new Date()) {
  if (now >= new Date(event.endTime)) return 'ended';
  if (now >= new Date(event.startTime)) return 'ongoing';
  if (now < new Date(event.regOpenAt)) return 'not_open';
  if (now >= new Date(event.regCloseAt)) return 'closed';
  if (registeredCount >= event.capacity) return 'full';
  return 'open';
}

module.exports = { getEventStatus };
