// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useEffect, useState } from 'react';
import { Alert, Button, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import api, { errMsg } from '../api';
import { useCategories } from '../CategoriesContext';
import ConfirmModal from '../components/ConfirmModal';
import { CategoryLabel, Cover, SeatBar, StatusTag } from '../components/EventBits';
import { formatDate, formatShort, formatTime, weekday } from '../dateUtils';

const REASON = { closed: 'Đã đóng đăng ký', full: 'Đã hết chỗ', ongoing: 'Sự kiện đang diễn ra', ended: 'Sự kiện đã kết thúc' };

function Section({ title, children }) {
  return <section className="d-flex flex-column gap-2"><h2 className="cap mb-0">{title}</h2>{children}</section>;
}

// BR-49: link, Meeting ID, mật khẩu chỉ có trong dữ liệu khi người xem được phép; hướng dẫn có ngay sau khi đăng ký
function OnlineInfo({ e }) {
  const o = e.online;
  const rows = [['Nền tảng', o.platform], o.guide && ['Hướng dẫn', o.guide], o.link && ['Link', <a href={o.link} key="l" target="_blank" rel="noreferrer">{o.link.replace(/^https?:\/\//, '')}</a>],
    o.meetingId && ['Meeting ID', <span className="mono" key="m">{o.meetingId}</span>], o.password && ['Mật khẩu', <span className="mono" key="p">{o.password}</span>]].filter(Boolean);
  return (
    <div className="sheet p-3 d-flex flex-column gap-1" style={{ background: 'var(--paper)', fontSize: 14 }}>
      {rows.map(([k, v]) => <div key={k} className="d-flex gap-3"><span className="text-ink-2" style={{ width: 92, flex: '0 0 92px' }}>{k}</span><span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{v}</span></div>)}
      {o.link
        ? <Button as="a" href={o.link} target="_blank" rel="noreferrer" variant="primary" className="mt-2">Vào phòng họp</Button>
        : <span className="text-ink-2 pt-2 rule-top mt-1">{e.status === 'ended' ? 'Sự kiện đã kết thúc, thông tin phòng họp không còn hiển thị.'
          : e.isRegistered ? `Link, Meeting ID và mật khẩu hiện lúc ${formatTime(e.startTime)}, ${formatDate(e.startTime)}, khi sự kiện bắt đầu.`
            : 'Hướng dẫn, link và mật khẩu chỉ dành cho người đã đăng ký.'}</span>}
    </div>
  );
}

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { error: categoryError } = useCategories();
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState(null);
  const [tick, setTick] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const key = `${id}:${user?._id || ''}:${user?.role || ''}:${tick}`;
  const e = result?.key === key ? result.data : null;
  const error = failure?.key === key ? failure.message : '';

  useEffect(() => {
    let active = true;
    let timer;
    // BR-16, BR-49: luôn dùng thông tin backend đã lọc; không giữ dữ liệu của người xem trước.
    api.get(`/public/events/${id}`).then(({ data }) => {
      if (!active) return;
      setResult({ key, data });
      const next = [data.regOpenAt, data.regCloseAt, data.startTime, data.endTime]
        .map((value) => new Date(value).getTime()).filter((value) => value > Date.now());
      if (next.length) timer = setTimeout(() => setTick((value) => value + 1), Math.min(Math.min(...next) - Date.now() + 50, 2_147_483_647));
    }, (err) => { if (active) setFailure({ key, message: err.response?.status === 404 ? 'Không tìm thấy sự kiện' : errMsg(err) }); });
    return () => { active = false; clearTimeout(timer); };
  }, [id, key]);
  useEffect(() => {
    const reload = () => setTick((value) => value + 1);
    window.addEventListener('focus', reload);
    return () => window.removeEventListener('focus', reload);
  }, []);

  if (error) return <Alert variant="danger">{error} <Button size="sm" variant="outline-dark" onClick={() => setTick((value) => value + 1)}>Thử lại</Button></Alert>;
  if (!e) return <Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner>;

  const mine = !!user && (e.createdBy._id === user._id || user.role === 'admin');
  const started = ['ongoing', 'ended'].includes(e.status);
  let action;
  if (!user) action = <><Button variant="primary" as={Link} to="/login" state={{ from: `/events/${id}` }} style={{ minHeight: 44 }}>Đăng nhập để đăng ký</Button><span className="text-ink-2" style={{ fontSize: 14 }}>Đăng nhập xong sẽ quay lại trang này.</span></>;
  else if (mine) action = <div className="d-flex gap-2"><Button variant="outline-dark" as={Link} to={`/events/${id}/participants`} className="flex-fill">Người tham gia</Button><Button variant="outline-dark" as={Link} to={`/events/${id}/edit`} disabled={started} className="flex-fill">Sửa</Button></div>;
  else if (e.isRegistered) action = !started && <div className="d-flex gap-2"><Button variant="outline-dark" as={Link} to={`/events/${id}/register`} disabled={e.status === 'closed'} className="flex-fill">Sửa thông tin</Button><Button variant="outline-danger" className="flex-fill" onClick={() => setConfirm(true)}>Huỷ đăng ký</Button></div>;
  else if (e.status === 'open') action = <Button variant="primary" as={Link} to={`/events/${id}/register`} style={{ minHeight: 44 }}>Đăng ký tham gia</Button>;
  else action = <Button variant="outline-dark" disabled style={{ minHeight: 44 }}>{e.status === 'not_open' ? `Mở đăng ký lúc ${formatShort(e.regOpenAt)}` : REASON[e.status]}</Button>;

  return (
    <>
      {categoryError && <Alert variant="danger">{categoryError}</Alert>}
      <nav aria-label="Đường dẫn" className="text-ink-2 mb-3" style={{ fontSize: 14 }}><Link to="/open">Đang mở đăng ký</Link> / <span className="text-body fw-semibold" aria-current="page">{e.title}</span></nav>
      <div className="sheet mb-4" style={{ overflow: 'hidden' }}><Cover event={e} height={240} /></div>
      <div className="d-flex flex-wrap gap-4 align-items-start">
        <div className="sheet sheet-top p-4 d-flex flex-column gap-4" style={{ flex: '999 1 560px', minWidth: 0 }}>
          <div className="d-flex flex-column gap-2">
            <CategoryLabel name={e.category} />
            <h1 className="mb-0" style={{ fontSize: 32, fontWeight: 700 }}>{e.title}</h1>
            <span className="text-ink-2" style={{ fontSize: 14 }}>Tổ chức bởi <b className="text-body">{e.createdBy.name}</b></span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 24 }}>
            <Section title="Thời gian"><span>{weekday(e.startTime)}, <span className="mono">{formatDate(e.startTime)}</span> · <span className="mono">{formatTime(e.startTime)}</span> đến <span className="mono">{formatTime(e.endTime)}</span></span></Section>
            <Section title="Địa điểm">{e.mode === 'online' ? <><span>Online · {e.online.platform}</span><OnlineInfo e={e} /></> : <span>{e.location}</span>}</Section>
          </div>
          <Section title="Mô tả"><p className="mb-0" style={{ lineHeight: 1.6 }}>{e.description || 'Chưa có mô tả.'}</p></Section>
        </div>
        <aside className="sheet p-4 d-flex flex-column gap-3" style={{ flex: '1 1 320px', minWidth: 0 }} aria-label="Đăng ký">
          <div className="d-flex align-items-center justify-content-between gap-2">
            <h2 className="mb-0" style={{ fontSize: 20, fontWeight: 600 }}>Đăng ký tham gia</h2>
            {e.isRegistered ? <span className="cap cap-ink">✓ Đã đăng ký</span> : <StatusTag status={e.status} />}
          </div>
          <SeatBar count={e.registeredCount} capacity={e.capacity} />
          <div className="d-flex flex-column gap-1" style={{ fontSize: 14 }}>
            <span>Mở đăng ký: <b className="mono">{formatShort(e.regOpenAt)}</b></span>
            <span>Đóng đăng ký: <b className="mono">{formatShort(e.regCloseAt)}</b></span>
          </div>
          {action}
          <p className="mb-0 pt-3 rule-top text-ink-2" style={{ fontSize: 14 }}>Sửa thông tin đăng ký được đến khi đóng đăng ký; huỷ được trước giờ bắt đầu.</p>
        </aside>
      </div>
      <ConfirmModal
        show={confirm}
        title="Huỷ đăng ký?"
        body={`Bạn sẽ mất chỗ trong “${e.title}”. Nếu còn hạn và còn chỗ, bạn có thể đăng ký lại.`}
        confirmLabel="Huỷ đăng ký"
        // BR-35, BR-48: xác nhận rồi huỷ bằng API TV3, tải lại chi tiết từ server.
        onConfirm={async () => { await api.delete(`/events/${id}/register`); setTick((t) => t + 1); }}
        onHide={() => setConfirm(false)}
      />
    </>
  );
}
