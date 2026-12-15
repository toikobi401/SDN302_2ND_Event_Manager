// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md

// [{ day: 'thứ Ba, 15/12/2026', events: [...] }], giữ thứ tự đầu vào
export function groupByDay(events) {
  const groups = new Map();
  for (const event of events) {
    const date = new Date(event.startTime);
    const key = date.toLocaleDateString('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(event);
  }
  return [...groups.entries()].map(([day, items]) => ({ day, events: items }));
}

// 'HH:mm' theo vi-VN
export function formatTime(date) {
  return new Date(date).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// 'YYYY-MM-DDTHH:mm' theo giờ địa phương (cho input datetime-local); KHÔNG dùng toISOString().slice
export function toLocalInput(date) {
  const value = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}`;
}
