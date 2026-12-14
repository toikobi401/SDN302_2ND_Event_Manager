// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// Admin: mọi sự kiện, tab Sắp tới / Đã qua (BR-28), tìm theo tên, lọc người tạo; sửa, xoá, đóng đăng ký, xem người tham gia.
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Nav, Spinner, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { errMsg } from '../api';
import ConfirmModal from '../components/ConfirmModal';
import { CategoryLabel, StatusTag } from '../components/EventBits';
import PageHeader from '../components/PageHeader';
import { formatDate, formatShort, formatTime } from '../dateUtils';
import * as mock from '../mocks/api';

const windowLine = (e) => ({
  open: `Đăng ký đến ${formatShort(e.regCloseAt)}`, full: `Đăng ký đến ${formatShort(e.regCloseAt)}`,
  not_open: `Mở lúc ${formatShort(e.regOpenAt)}`, closed: `Đã đóng ${formatShort(e.regCloseAt)}`,
}[e.status] || '');

export default function AdminEvents() {
  const [tab, setTab] = useState('upcoming');
  const [q, setQ] = useState('');
  const [owner, setOwner] = useState('');
  const [list, setList] = useState(null);
  const [all, setAll] = useState([]);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const [confirm, setConfirm] = useState(null); // { kind: 'close' | 'delete', event }

  useEffect(() => {
    let alive = true;
    // TODO(TV2): api.get('/events', { params: { tab, q, owner } })
    mock.listEvents({ tab, q, owner }).then((d) => alive && setList(d), (err) => alive && setError(errMsg(err)));
    return () => { alive = false; };
  }, [tab, q, owner, tick]);

  useEffect(() => {
    // Số đếm của tab và danh sách người tạo lấy từ toàn bộ sự kiện.
    // TODO(TV2): api.get('/events') (không lọc) hoặc để backend trả sẵn số đếm
    mock.listEvents().then(setAll, () => {});
  }, [tick]);

  const now = mock.mockNow();
  const counts = { upcoming: all.filter((e) => new Date(e.endTime) > now).length, past: all.filter((e) => new Date(e.endTime) <= now).length };
  const owners = [...new Map(all.map((e) => [e.createdBy._id, e.createdBy.name])).entries()];
  const reload = () => setTick((t) => t + 1);

  const doConfirm = async () => {
    const { kind, event } = confirm;
    // TODO(TV2): api.post(`/events/${id}/close`) hoặc api.delete(`/events/${id}`)
    if (kind === 'close') await mock.closeRegistration(event._id);
    else await mock.deleteEvent(event._id);
    reload();
  };

  return (
    <>
      <PageHeader title="Quản lý sự kiện" sub="Tất cả sự kiện trong hệ thống. Admin sửa, xoá và xem người tham gia của mọi sự kiện.">
        <Button variant="primary" as={Link} to="/events/new">Tạo sự kiện</Button>
      </PageHeader>

      <Nav variant="underline" activeKey={tab} onSelect={(k) => setTab(k)} className="mb-3">
        <Nav.Item><Nav.Link eventKey="upcoming">Sắp tới <span className="mono text-ink-2">({counts.upcoming})</span></Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="past">Đã qua <span className="mono text-ink-2">({counts.past})</span></Nav.Link></Nav.Item>
      </Nav>

      <Form className="sheet p-3 mb-3 d-flex flex-wrap gap-3 align-items-end" role="search" onSubmit={(ev) => ev.preventDefault()}>
        <Form.Group controlId="ae-q" style={{ flex: '3 1 280px' }}>
          <Form.Label>Tìm theo tên</Form.Label>
          <Form.Control type="search" value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Nhập tên sự kiện" />
        </Form.Group>
        <Form.Group controlId="ae-owner" style={{ flex: '1 1 220px' }}>
          <Form.Label>Người tạo</Form.Label>
          <Form.Select value={owner} onChange={(ev) => setOwner(ev.target.value)}>
            <option value="">Tất cả người tạo</option>
            {owners.map(([oid, name]) => <option key={oid} value={oid}>{name}</option>)}
          </Form.Select>
        </Form.Group>
      </Form>

      {error && <Alert variant="danger">{error}</Alert>}
      {!list ? (
        <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>
      ) : (
        <div className="sheet">
          <Table responsive hover size="sm" className="align-top">
            <thead>
              <tr><th>Sự kiện</th><th>Thời gian</th><th>Người tạo</th><th>Đăng ký</th><th>Trạng thái</th><th className="text-end">Thao tác</th></tr>
            </thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={6} className="text-center text-ink-2 py-4">Không có sự kiện nào khớp bộ lọc.</td></tr>}
              {list.map((e) => (
                <tr key={e._id}>
                  <td style={{ minWidth: 220 }}>
                    <div className="d-flex flex-column gap-1">
                      <Link to={`/events/${e._id}`} className="fw-semibold text-decoration-none">{e.title}</Link>
                      <CategoryLabel name={e.category} />
                    </div>
                  </td>
                  <td className="mono" style={{ whiteSpace: 'nowrap' }}>{formatDate(e.startTime)}<br />{formatTime(e.startTime)} – {formatTime(e.endTime)}</td>
                  <td>{e.createdBy.name}</td>
                  <td style={{ minWidth: 110 }}>
                    <span className="mono">{e.registeredCount} / {e.capacity}</span>
                    <div className="seatbar mt-1"><div style={{ width: `${Math.max(2, Math.round((e.registeredCount * 100) / e.capacity))}%` }} /></div>
                  </td>
                  <td>
                    <div className="d-flex flex-column gap-1"><StatusTag status={e.status} /><span className="text-ink-2" style={{ fontSize: 12 }}>{windowLine(e)}</span></div>
                  </td>
                  <td>
                    <div className="d-flex flex-wrap gap-2 justify-content-end">
                      <Button size="sm" variant="outline-dark" as={Link} to={`/events/${e._id}/participants`}>Người tham gia</Button>
                      <Button size="sm" variant="outline-dark" as={Link} to={`/events/${e._id}/edit`}>Sửa</Button>
                      {['open', 'full'].includes(e.status) && <Button size="sm" variant="outline-dark" onClick={() => setConfirm({ kind: 'close', event: e })}>Đóng đăng ký</Button>}
                      <Button size="sm" variant="outline-danger" onClick={() => setConfirm({ kind: 'delete', event: e })}>Xoá</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
      <p className="form-text mt-2">Trạng thái tự tính theo thứ tự: Đã kết thúc, Đang diễn ra, Chưa mở đăng ký, Đã đóng đăng ký, Hết chỗ, Đang mở (BR-27).</p>

      <ConfirmModal
        show={!!confirm}
        onHide={() => setConfirm(null)}
        onConfirm={doConfirm}
        title={confirm?.kind === 'close' ? 'Đóng đăng ký ngay?' : 'Xoá sự kiện?'}
        confirmLabel={confirm?.kind === 'close' ? 'Đóng đăng ký' : 'Xoá sự kiện'}
        body={!confirm ? '' : confirm.kind === 'close'
          ? `“${confirm.event.title}” sẽ ngừng nhận đăng ký từ bây giờ. ${confirm.event.registeredCount} người đã đăng ký vẫn giữ chỗ.`
          : `“${confirm.event.title}” và ${confirm.event.registeredCount} lượt đăng ký của nó sẽ bị xoá. Không thể hoàn tác.`}
      />
    </>
  );
}
