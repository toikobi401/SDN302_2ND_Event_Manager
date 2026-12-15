// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// "Sự kiện đã đăng ký": tab Sắp tới / Đã qua theo giờ kết thúc (BR-28); sửa thông tin (BR-34), huỷ (BR-35, BR-55);
// vé vào cửa của sự kiện trực tiếp mở bằng nút → hộp thoại (canvas 13, 17; BR-53).
import { useEffect, useState } from 'react';
import { Alert, Button, Nav, Spinner, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';

import { formatShort, formatTime, weekday } from '../dateUtils';
import { CategoryLabel, StatusTag } from '../components/EventBits';
import ConfirmModal from '../components/ConfirmModal';
import TicketModal from '../components/TicketModal';
import PageHeader from '../components/PageHeader';

const phoneView = (p) => p.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');

export default function MyRegistrations() {
  const [tab, setTab] = useState('upcoming');
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [cancel, setCancel] = useState(null);
  const [ticketFor, setTicketFor] = useState(null); // id sự kiện đang mở vé

  useEffect(() => {
    let alive = true;
    // GET /api/registrations/mine — lấy cả hai tab một lần để đếm số trên tab (BR-28)
    api.get('/registrations/mine').then(({ data }) => alive && setRows(data), (err) => alive && setError(errMsg(err)));
    return () => { alive = false; };
  }, [tick]);

  const now = new Date();
  const upcoming = (rows || []).filter((x) => new Date(x.event.endTime) > now);
  const past = (rows || []).filter((x) => new Date(x.event.endTime) <= now);
  const shown = tab === 'upcoming' ? upcoming : past;

  return (
    <>
      <PageHeader title="Sự kiện đã đăng ký" sub="Sửa thông tin được đến khi đóng đăng ký; huỷ được trước giờ bắt đầu. Sự kiện trực tiếp: bấm “Hiện vé vào cửa” để lấy mã QR và mã vé, vé hiện từ 1 tiếng trước giờ bắt đầu.">
        <Button as={Link} to="/open" variant="outline-dark">Tìm sự kiện đang mở</Button>
      </PageHeader>
      <Nav variant="underline" activeKey={tab} onSelect={(k) => setTab(k)} className="mb-3">
        <Nav.Item><Nav.Link eventKey="upcoming">Sắp tới <span className="mono text-ink-2">({upcoming.length})</span></Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="past">Đã qua <span className="mono text-ink-2">({past.length})</span></Nav.Link></Nav.Item>
      </Nav>
      {error && <Alert variant="danger">{error}</Alert>}
      {!rows && !error && <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>}
      {rows && !shown.length && (
        <p className="text-ink-2 text-center py-5">{tab === 'upcoming' ? <>Bạn chưa đăng ký sự kiện nào sắp tới. <Link to="/open">Xem sự kiện đang mở</Link>.</> : 'Chưa có sự kiện nào đã qua.'}</p>
      )}
      {!!shown.length && (
        <div className="sheet" style={{ overflowX: 'auto' }}>
          <Table style={{ minWidth: 1040 }}>
            <thead><tr><th style={{ width: '22%' }}>Sự kiện</th><th style={{ width: '13%' }}>Thời gian</th><th style={{ width: '16%' }}>Địa điểm</th><th style={{ width: '20%' }}>Thông tin đăng ký</th><th style={{ width: '15%' }}>Vé vào cửa</th><th style={{ width: '14%' }}>Thao tác</th></tr></thead>
            <tbody>
              {shown.map(({ registration: r, event: e }) => {
                const closed = now >= new Date(e.regCloseAt), started = now >= new Date(e.startTime);
                return (
                  <tr key={r._id}>
                    <td><div className="d-flex flex-column gap-1">
                      <Link to={`/events/${e._id}`} className="fw-semibold text-decoration-none">{e.title}</Link>
                      <CategoryLabel name={e.category} /><StatusTag status={e.status} />
                    </div></td>
                    <td>{weekday(e.startTime)}<br /><span className="mono">{formatShort(e.startTime)}</span><br /><span className="mono text-ink-2">đến {formatTime(e.endTime)}</span></td>
                    <td>{e.mode !== 'online' ? e.location : (
                      <div className="d-flex flex-column gap-1">
                        <span>Online · {e.online?.platform}</span>
                        {e.online?.link ? (
                          <><a href={e.online.link} target="_blank" rel="noreferrer">{e.online.link.replace(/^https?:\/\//, '')}</a>
                            <span className="mono" style={{ fontSize: 13 }}>ID {e.online.meetingId} · MK {e.online.password}</span></>
                        ) : <span className="text-ink-2" style={{ fontSize: 13 }}>Link và mật khẩu hiện lúc <span className="mono">{formatShort(e.startTime)}</span></span>}
                      </div>
                    )}</td>
                    <td><div className="d-flex flex-column gap-1" style={{ fontSize: 13 }}>
                      <span>SĐT <span className="mono">{phoneView(r.phone)}</span></span>
                      <span>Ghi chú: {r.note || 'không có'}</span>
                      <span className="text-ink-2">Đăng ký lúc <span className="mono">{formatShort(r.createdAt)}</span></span>
                      <span className="text-ink-2">{closed ? 'Đã đóng đăng ký' : <>Sửa được đến <span className="mono">{formatShort(e.regCloseAt)}</span></>}</span>
                    </div></td>
                    <td>{e.mode === 'online' ? <span className="text-ink-2" style={{ fontSize: 13 }}>Online · không cần vé</span> : (
                      <div className="d-flex flex-column gap-1 align-items-start">
                        <Button size="sm" variant="outline-dark" onClick={() => setTicketFor(e._id)}>Hiện vé vào cửa</Button>
                        {r.checkedInAt && <span className="cap cap-ink">✓ Đã vào lúc {formatTime(r.checkedInAt)}</span>}
                      </div>
                    )}</td>
                    <td><div className="d-flex flex-column gap-2">
                      {closed
                        ? <Button size="sm" variant="outline-dark" disabled title="Đăng ký đã đóng, không sửa được thông tin">Sửa thông tin</Button>
                        : <Button size="sm" as={Link} to={`/events/${e._id}/register`} variant="outline-dark">Sửa thông tin</Button>}
                      <Button size="sm" variant="outline-danger" disabled={started || !!r.checkedInAt} title={r.checkedInAt ? 'Đã vào cửa, không huỷ được nữa' : undefined} onClick={() => setCancel(e)}>Huỷ đăng ký</Button>
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}
      <TicketModal eventId={ticketFor} onHide={() => setTicketFor(null)} />
      <ConfirmModal
        show={!!cancel} onHide={() => setCancel(null)} title="Huỷ đăng ký?" confirmLabel="Huỷ đăng ký"
        body={cancel ? `Bạn sẽ mất chỗ trong “${cancel.title}”. Nếu còn hạn và còn chỗ, bạn có thể đăng ký lại.` : ''}
        onConfirm={async () => { await api.delete(`/events/${cancel._id}/register`); setTick((t) => t + 1); }} // BR-35
      />
    </>
  );
}
