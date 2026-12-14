// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// Mảnh giao diện dùng chung cho sự kiện (docs/DESIGN.md): nhãn trạng thái, danh mục, thanh số chỗ, ô ngày, poster ảnh bìa.
import { CATEGORIES } from '../mocks/data';

// TODO(TV2): lấy danh mục từ GET /api/public/categories một lần khi mở app (BR-17), bỏ import từ mocks
export const categoryOf = (name) => CATEGORIES.find((c) => c.name === name) || CATEGORIES[CATEGORIES.length - 1];

export const STATUS = {
  open: 'Đang mở', not_open: 'Chưa mở đăng ký', closed: 'Đã đóng đăng ký', full: 'Hết chỗ', ongoing: '● Đang diễn ra', ended: 'Đã kết thúc',
};

export function Tag({ children, tone }) {
  return <span className={`cap ${tone === 'ink' ? 'cap-ink' : tone === 'live' ? 'cap-live' : ''}`}>{children}</span>;
}
export function StatusTag({ status }) {
  return <Tag tone={status === 'ongoing' ? 'live' : ['open', 'full'].includes(status) ? 'ink' : undefined}>{STATUS[status]}</Tag>;
}
export function CategoryLabel({ name }) {
  return <span className="d-inline-flex align-items-center gap-2 text-ink-2" style={{ fontSize: 14 }}><span className="swatch" style={{ background: categoryOf(name).color }} />{name}</span>;
}
export function SeatBar({ count, capacity }) {
  return (
    <div className="d-flex flex-column gap-1">
      <div className="d-flex justify-content-between" style={{ fontSize: 14 }}>
        <span>Còn <b className="mono">{Math.max(0, capacity - count)}</b> / <span className="mono">{capacity}</span> chỗ</span>
        <span className="text-ink-2"><span className="mono">{count}</span> đã đăng ký</span>
      </div>
      <div className="seatbar"><div style={{ width: `${Math.max(2, Math.round((count * 100) / capacity))}%` }} /></div>
    </div>
  );
}
export function DateTile({ date }) {
  const d = new Date(date);
  return (
    <div className="date-tile">
      <span className="cap">TH {d.getMonth() + 1}</span>
      <span className="mono">{String(d.getDate()).padStart(2, '0')}</span>
    </div>
  );
}
// Ảnh bìa; chưa có ảnh thì là poster chữ: danh mục + ngày mono trên nền màu danh mục
export function Cover({ event, height = 140, label }) {
  const c = categoryOf(event.category), d = new Date(event.startTime);
  const bg = event.coverUrl ? { backgroundImage: `url(${event.coverUrl})` } : { background: c.tint };
  return (
    <div className="cover" style={{ height, ...bg }}>
      <div className="d-flex justify-content-between align-items-center">
        <span className="cap cap-ink d-inline-flex align-items-center gap-2"><span className="swatch" style={{ background: c.color }} />{event.category}</span>
        {event.mode === 'online' && <span className="cap cap-ink">Online</span>}
      </div>
      <div className="d-flex justify-content-between align-items-end">
        {!event.coverUrl && <span className="date">{String(d.getDate()).padStart(2, '0')}.{String(d.getMonth() + 1).padStart(2, '0')}</span>}
        {label && <span className="text-ink-2" style={{ fontSize: 12 }}>{label}</span>}
      </div>
    </div>
  );
}
