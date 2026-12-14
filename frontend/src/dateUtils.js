// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
const pad = (n) => String(n).padStart(2, '0');
const WD = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export const dayKey = (date) => { const d = new Date(date); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
// 'HH:mm' giờ địa phương
export const formatTime = (date) => { const d = new Date(date); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// 'dd/mm/yyyy'
export const formatDate = (date) => { const d = new Date(date); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
// 'HH:mm dd/mm' — dùng cho mốc đăng ký
export const formatShort = (date) => { const d = new Date(date); return `${formatTime(d)} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
export const weekday = (date) => WD[new Date(date).getDay()];

// 'YYYY-MM-DDTHH:mm' theo giờ địa phương (cho input datetime-local); KHÔNG dùng toISOString().slice
export function toLocalInput(date) {
  if (!date) return '';
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
// Ngược lại: giá trị datetime-local (giờ địa phương) → ISO để gửi API
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : '');

// [{ key, date, events }] theo ngày bắt đầu, giữ thứ tự đầu vào
export function groupByDay(events) {
  const groups = [];
  for (const e of events) {
    const key = dayKey(e.startTime);
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) { g = { key, date: new Date(e.startTime), events: [] }; groups.push(g); }
    g.events.push(e);
  }
  return groups;
}
