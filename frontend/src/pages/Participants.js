// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Người tham gia (BR-37): người tạo, ban tổ chức (BR-52) và admin; người khác → màn hình không có quyền (API 403).
// Sự kiện trực tiếp: cột Vào cửa, nút Soát vé (BR-54). Khối Ban tổ chức: chỉ người tạo thêm/bớt (BR-52).
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Spinner, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { useAuth } from '../AuthContext';
import { formatShort, formatTime, weekday } from '../dateUtils';
import { DateTile, StatusTag } from '../components/EventBits';
import { initials } from '../components/AppNav';
import PageHeader from '../components/PageHeader';

const phoneView = (p) => p.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');

// Ban tổ chức: ai mở được trang này đều xem được danh sách; chỉ người tạo thêm (bằng email) và gỡ
function Organizers({ eventId, isCreator }) {
  const [list, setList] = useState(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get(`/events/${eventId}/organizers`).then(({ data }) => setList(data), (err) => setError(errMsg(err))); }, [eventId]);
  const run = async (req) => {
    setBusy(true); setError('');
    try { setList((await req).data); return true; } catch (err) { setError(errMsg(err)); return false; } finally { setBusy(false); }
  };
  const add = async (ev) => { ev.preventDefault(); if (await run(api.post(`/events/${eventId}/organizers`, { email }))) setEmail(''); };
  return (
    <section className="sheet mt-4" aria-labelledby="org-title">
      <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 p-3" style={{ borderBottom: '1px solid var(--rule)' }}>
        <h2 id="org-title" className="mb-0" style={{ fontSize: 16, fontWeight: 600 }}>Ban tổ chức</h2>
        <span className="text-ink-2" style={{ fontSize: 13 }}>Được soát vé và xem danh sách này.{isCreator ? ' Chỉ bạn (người tạo) thêm, bớt thành viên.' : ''}</span>
      </div>
      <div className="p-3 d-flex flex-column gap-3">
        {error && <Alert variant="danger" className="mb-0">{error}</Alert>}
        {isCreator && (
          <Form onSubmit={add} className="d-flex flex-wrap gap-2 align-items-end">
            <Form.Group controlId="org-email" style={{ flex: '1 1 300px' }}>
              <Form.Label>Email thành viên</Form.Label>
              <Form.Control type="email" required value={email} onChange={(ev) => setEmail(ev.target.value)} placeholder="email@vidu.com" />
            </Form.Group>
            <Button type="submit" variant="primary" disabled={busy || !email.trim()} style={{ minHeight: 44 }}>Thêm vào ban tổ chức</Button>
            <Form.Text className="w-100 mt-0">Không thêm được admin, tài khoản bị khoá, hay người đã đăng ký sự kiện này.</Form.Text>
          </Form>
        )}
        {!list ? <Spinner animation="border" size="sm" role="status"><span className="visually-hidden">Đang tải…</span></Spinner>
          : !list.length ? <p className="mb-0 text-ink-2" style={{ fontSize: 14 }}>Chưa có thành viên ban tổ chức.</p> : (
            <ul className="list-unstyled mb-0" style={{ borderTop: '1px solid var(--rule)' }}>
              {list.map((u) => (
                <li key={u._id} className="d-flex align-items-center gap-3 py-2" style={{ borderBottom: '1px solid var(--rule)' }}>
                  <span className="avatar">{initials(u.name)}</span>
                  <span className="d-flex flex-column" style={{ flex: 1, minWidth: 0 }}><span className="fw-semibold">{u.name}</span><span className="text-ink-2" style={{ fontSize: 14 }}>{u.email}</span></span>
                  {isCreator && <Button size="sm" variant="outline-danger" disabled={busy} onClick={() => run(api.delete(`/events/${eventId}/organizers/${u._id}`))}>Gỡ</Button>}
                </li>
              ))}
            </ul>
          )}
      </div>
    </section>
  );
}

export default function Participants() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null); // { status, message }

  useEffect(() => {
    let alive = true;
    // GET /api/events/:id/participants → { event, participants } (BR-37)
    api.get(`/events/${id}/participants`).then(({ data: d }) => alive && setData(d), (err) => alive && setError({ status: err.response?.status, message: errMsg(err) }));
    return () => { alive = false; };
  }, [id]);

  if (error?.status === 403) {
    return (
      <section role="alert" className="sheet sheet-top p-4 mx-auto my-5 text-center d-flex flex-column align-items-center gap-3" style={{ maxWidth: 520 }}>
        <h1 className="mb-0" style={{ fontSize: 25, fontWeight: 700 }}>Bạn không có quyền xem trang này</h1>
        <p className="mb-0 text-ink-2">Chỉ người tạo sự kiện, ban tổ chức và admin xem được danh sách người tham gia.</p>
        <Button as={Link} to="/events" variant="primary">Về trang Sự kiện</Button>
      </section>
    );
  }
  if (error) return <Alert variant="danger">{error.message}</Alert>;
  if (!data) return <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>;

  const { event: e, participants, checkedInCount } = data;
  const offline = e.mode !== 'online';
  const isCreator = !!user && e.createdBy._id === user._id;
  const canCheckIn = offline && (isCreator || e.isOrganizer); // BR-54: admin không soát vé
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-3 text-ink-2" style={{ fontSize: 14 }}>
        <Link to="/events">Sự kiện</Link> / <Link to={`/events/${e._id}`}>{e.title}</Link> / <span className="fw-semibold text-body">Người tham gia</span>
      </nav>
      <PageHeader title="Người tham gia" sub="Người tạo sự kiện, ban tổ chức và admin xem được trang này, kể cả SĐT và ghi chú.">
        <Button as={Link} to="/events" variant="outline-dark">Quay lại</Button>
        {canCheckIn && <Button as={Link} to={`/events/${e._id}/checkin`} variant="primary">Soát vé</Button>}
      </PageHeader>

      <section className="sheet p-3 d-flex flex-wrap gap-3 align-items-center mb-4" aria-label="Sự kiện">
        <DateTile date={e.startTime} />
        <div className="d-flex flex-column gap-1" style={{ flex: '999 1 420px', minWidth: 0 }}>
          <div className="d-flex flex-wrap align-items-center gap-3">
            <h2 className="mb-0" style={{ fontSize: 20, fontWeight: 600 }}>{e.title}</h2><StatusTag status={e.status} />
          </div>
          <div className="meta">
            <span>{weekday(e.startTime)} <span className="mono">{formatShort(e.startTime)} đến {formatTime(e.endTime)}</span></span><span className="sep">/</span>
            <span>{e.mode === 'online' ? `Online · ${e.online?.platform || ''}` : e.location}</span><span className="sep">/</span>
            <span>Đăng ký <span className="mono">{formatShort(e.regOpenAt)}</span> đến <span className="mono">{formatShort(e.regCloseAt)}</span></span>
          </div>
        </div>
        <div className="text-end" style={{ flex: '1 0 auto' }}>
          <div className="mono" style={{ fontSize: 32, fontWeight: 600, lineHeight: 1 }}>{e.registeredCount}<span className="text-ink-2" style={{ fontSize: 16 }}> / {e.capacity} chỗ</span></div>
        </div>
      </section>

      <section className="sheet" aria-labelledby="list-title">
        <div className="d-flex justify-content-between align-items-baseline p-3 rule-top" style={{ borderTop: 0 }}>
          <h2 id="list-title" className="mb-0" style={{ fontSize: 16, fontWeight: 600 }}>Danh sách đăng ký</h2>
          <span className="text-ink-2" style={{ fontSize: 13 }}>Theo thứ tự đăng ký{offline && <> · <b className="mono text-body">{checkedInCount}/{participants.length}</b> đã vào cửa</>}</span>
        </div>
        {!participants.length ? <p className="text-ink-2 text-center py-4 mb-0">Chưa có ai tham gia.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <Table style={{ minWidth: 900 }}>
              <thead><tr><th style={{ width: '6%' }}>STT</th><th style={{ width: '21%' }}>Họ tên</th><th style={{ width: '20%' }}>Email</th><th style={{ width: '14%' }}>Số điện thoại</th><th style={{ width: '17%' }}>Ghi chú</th><th style={{ width: '12%' }}>Đăng ký lúc</th>{offline && <th style={{ width: '10%' }}>Vào cửa</th>}</tr></thead>
              <tbody>
                {participants.map((p, i) => (
                  <tr key={p._id}>
                    <td className="mono text-ink-2">{i + 1}</td>
                    <td><span className="d-inline-flex align-items-center gap-2"><span className="avatar">{initials(p.name)}</span><span className="fw-semibold">{p.name}</span></span></td>
                    <td>{p.email ? <a href={`mailto:${p.email}`}>{p.email}</a> : <span className="text-ink-2">—</span>}</td>
                    <td><a className="mono" href={`tel:${p.phone}`}>{phoneView(p.phone)}</a></td>
                    <td className={p.note ? '' : 'text-ink-2'}>{p.note || 'Không có'}</td>
                    <td className="mono text-ink-2">{formatShort(p.registeredAt)}</td>
                    {offline && <td className={p.checkedInAt ? 'mono' : 'text-ink-2'}>{p.checkedInAt ? formatTime(p.checkedInAt) : '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </section>
      <Organizers eventId={e._id} isCreator={isCreator} />
    </>
  );
}
