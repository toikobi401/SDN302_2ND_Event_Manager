// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Danh sách lịch trình kiểu bảng giờ tàu (docs/DESIGN.md): dải ngày lịch bloc + hàng có cột giờ mono. Nút theo BR-40.
import { useState } from 'react';
import { Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import api, { assetUrl } from '../api';
import { dayKey, formatShort, formatTime, groupByDay, weekday } from '../dateUtils';
import { CategoryLabel, StatusTag, Tag } from './EventBits';
import ConfirmModal from './ConfirmModal';

const Sep = () => <span className="sep" aria-hidden="true">/</span>;
const BLOCKED = { closed: 'Đã đóng đăng ký', full: 'Đã hết chỗ' };

function regLabel(e) {
  if (e.status === 'not_open') return `Mở đăng ký ${formatShort(e.regOpenAt)}`;
  if (e.status === 'closed') return `Đã đóng đăng ký ${formatShort(e.regCloseAt)}`;
  if (e.status === 'open' || e.status === 'full') return `Đóng đăng ký ${formatShort(e.regCloseAt)}`;
  return null;
}

// Một hàng sự kiện; EventCalendar dùng lại cho thẻ chi tiết của khối được chọn.
// viewOnly (trang Sự kiện, BR-51): chỉ có nút Xem chi tiết; còn lại nút theo người xem (BR-40).
export function EventRow({ event: e, onChanged, viewOnly }) {
  const { user } = useAuth();
  const [ask, setAsk] = useState(null); // 'delete' | 'cancel'
  const isOwner = !!user && e.createdBy._id === user._id;
  const canManage = isOwner || user?.role === 'admin';
  const started = e.status === 'ongoing' || e.status === 'ended';
  const reg = regLabel(e);

  let actions = null;
  if (viewOnly) {
    actions = <Button as={Link} to={`/events/${e._id}`} variant="outline-dark">Xem chi tiết</Button>;
  } else if (e.isOrganizer) {
    // BR-52: thành viên ban tổ chức xem người tham gia và soát vé, không sửa hay xoá
    actions = (
      <>
        <Button as={Link} to={`/events/${e._id}/participants`} variant="outline-dark">Người tham gia <span className="mono fw-normal">{e.registeredCount}</span></Button>
        {e.mode !== 'online' && e.status !== 'ended' && <Button as={Link} to={`/events/${e._id}/checkin`} variant="outline-dark">Soát vé</Button>}
      </>
    );
  } else if (canManage) {
    actions = (
      <>
        <Button as={Link} to={`/events/${e._id}/participants`} variant="outline-dark">Người tham gia <span className="mono fw-normal">{e.registeredCount}</span></Button>
        {!started && <Button as={Link} to={`/events/${e._id}/edit`} variant="outline-dark">Sửa</Button>}
        <Button variant="outline-danger" onClick={() => setAsk('delete')}>Xoá</Button>
      </>
    );
  } else if (!started && user?.role !== 'admin') {
    if (e.isRegistered) actions = <Button variant="outline-dark" onClick={() => setAsk('cancel')}>Huỷ đăng ký</Button>;
    else if (e.status === 'open') actions = <Button as={Link} to={`/events/${e._id}/register`} variant="primary">Đăng ký</Button>;
    else actions = <Button variant="outline-dark" disabled>{e.status === 'not_open' ? `Mở đăng ký lúc ${formatShort(e.regOpenAt)}` : BLOCKED[e.status]}</Button>;
  }

  return (
    <article className={`event-row${e.status === 'ended' ? ' ended' : ''}${e.coverUrl ? ' has-cover' : ''}`}
      // Ảnh bìa làm nền cả hàng, phủ lớp màu giấy 84% để chữ vẫn đọc được (docs/DESIGN.md)
      style={e.coverUrl ? { backgroundImage: `linear-gradient(rgba(247,244,238,.84), rgba(247,244,238,.84)), url("${assetUrl(e.coverUrl)}")` } : undefined}>
      <div className="time">{formatTime(e.startTime)}<small>đến {formatTime(e.endTime)}</small></div>
      <div className="body">
        <h3 className="mb-0" style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.3 }}>
          <Link to={`/events/${e._id}`} className="text-decoration-none">{e.title}</Link>
        </h3>
        <div className="d-flex flex-wrap gap-3">
          {isOwner && <Tag tone="ink">Bạn tổ chức</Tag>}
          {e.isOrganizer && <Tag tone="ink">Ban tổ chức</Tag>}
          {e.isRegistered && <Tag tone="ink">✓ Đã đăng ký</Tag>}
          <StatusTag status={e.status} />
        </div>
        <div className="meta">
          <CategoryLabel name={e.category} /><Sep />
          <span>{e.mode === 'online' ? `Online · ${e.online?.platform || ''}` : e.location}</span><Sep />
          <span>{e.createdBy.name}</span><Sep />
          <span><span className="mono">{e.registeredCount}/{e.capacity}</span> chỗ</span>
          {reg && <><Sep /><span>{reg}</span></>}
        </div>
        {e.description && <p className="mb-0 text-ink-2" style={{ fontSize: 14 }}>{e.description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}

      <ConfirmModal
        show={ask === 'delete'} onHide={() => setAsk(null)} title="Xoá sự kiện?" confirmLabel="Xoá sự kiện"
        body={`“${e.title}” và ${e.registeredCount} lượt đăng ký của nó sẽ bị xoá. Không thể hoàn tác.`}
        onConfirm={async () => { await api.delete(`/events/${e._id}`); onChanged?.(); }} // BR-15
      />
      <ConfirmModal
        show={ask === 'cancel'} onHide={() => setAsk(null)} title="Huỷ đăng ký?" confirmLabel="Huỷ đăng ký"
        body={`Bạn sẽ mất chỗ trong “${e.title}”. Nếu còn hạn và còn chỗ, bạn có thể đăng ký lại.`}
        onConfirm={async () => { await api.delete(`/events/${e._id}/register`); onChanged?.(); }} // BR-35
      />
    </article>
  );
}

export function DayBand({ date }) {
  const d = new Date(date);
  const red = d.getDay() === 0 || dayKey(d) === dayKey(new Date()); // Chủ nhật và hôm nay in đỏ son
  return (
    <div className="day-band">
      <span className="num" style={{ color: red ? 'var(--accent)' : 'var(--ink)' }}>{String(d.getDate()).padStart(2, '0')}</span>
      <span className="cap cap-ink">{weekday(d)}</span>
      <span className="cap">Tháng {d.getMonth() + 1} · {d.getFullYear()}</span>
    </div>
  );
}

export default function EventList({ events, onChanged, viewOnly }) {
  if (!events.length) return <p className="text-ink-2 py-5 text-center">Chưa có sự kiện nào.</p>;
  return groupByDay(events).map((g) => (
    <section key={g.key} aria-label={`${weekday(g.date)} ${g.key}`}>
      <DayBand date={g.date} />
      {g.events.map((e) => <EventRow key={e._id} event={e} onChanged={onChanged} viewOnly={viewOnly} />)}
    </section>
  ));
}
