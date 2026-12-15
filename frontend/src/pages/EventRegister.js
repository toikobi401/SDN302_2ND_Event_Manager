// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Đăng ký tham gia (BR-31…34): form SĐT + ghi chú; đã đăng ký thì là chế độ sửa thông tin.
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import api, { errMsg } from '../api';
import { formatShort, formatTime, weekday } from '../dateUtils';
import { CategoryLabel, DateTile, SeatBar, StatusTag } from '../components/EventBits';
import PageHeader from '../components/PageHeader';

const REASON = { not_open: 'Sự kiện chưa mở đăng ký.', closed: 'Sự kiện đã đóng đăng ký.', full: 'Sự kiện đã hết chỗ.', ongoing: 'Sự kiện đã bắt đầu.', ended: 'Sự kiện đã kết thúc.' };

// Đã đăng ký: lấy sự kiện + lượt đăng ký từ GET /registrations/mine. Chưa đăng ký: GET /public/events/:id của TV1.
async function loadEvent(id) {
  const { data } = await api.get('/registrations/mine');
  const found = data.find((x) => String(x.event._id) === String(id));
  if (found) return { event: found.event, registration: found.registration };
  return { event: (await api.get(`/public/events/${id}`)).data, registration: null };
}

const save = (id, form, editing) => (editing ? api.put(`/events/${id}/register`, form) : api.post(`/events/${id}/register`, form));

export default function EventRegister() {
  const { id } = useParams();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [mine, setMine] = useState(null); // lượt đăng ký sẵn có → chế độ sửa
  const [form, setForm] = useState({ phone: '', note: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let alive = true;
    loadEvent(id).then(({ event: e, registration: r }) => {
      if (!alive) return;
      setEvent(e); setMine(r);
      if (r) setForm({ phone: r.phone, note: r.note || '' });
    }, (err) => alive && setError(errMsg(err)));
    return () => { alive = false; };
  }, [id]);

  if (!event) return error ? <Alert variant="danger">{error}</Alert> : <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>;

  const editing = !!mine;
  const locked = editing ? new Date() >= new Date(event.regCloseAt) : event.status !== 'open'; // BR-34 / BR-31
  const lockReason = editing ? 'Đăng ký đã đóng, không sửa được thông tin.' : REASON[event.status];

  const submit = async (ev) => {
    ev.preventDefault();
    setBusy(true); setError('');
    try {
      await save(id, form, editing);
      setEvent((await loadEvent(id)).event); // tải lại để có hướng dẫn tham gia (BR-49)
      setDone(true);
    } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };

  if (done) {
    return (
      <section className="sheet sheet-top p-4 mx-auto text-center d-flex flex-column align-items-center gap-3" style={{ maxWidth: 640 }} role="status">
        <h1 className="mb-0" style={{ fontSize: 25, fontWeight: 700 }}>{editing ? 'Đã lưu thông tin đăng ký' : 'Đăng ký thành công'}</h1>
        <p className="mb-0">Sự kiện <b>{event.title}</b> · {weekday(event.startTime)} {formatShort(event.startTime)}</p>
        {event.mode !== 'online' && (
          // BR-53: vé chỉ hiện từ 1 tiếng trước giờ bắt đầu, ở trang Đã đăng ký
          <div className="sheet p-3 text-start w-100" style={{ background: 'var(--paper)', fontSize: 14 }}>
            <b>Vé vào cửa</b> (mã QR và mã vé) hiện từ <b className="mono">{formatShort(new Date(new Date(event.startTime) - 36e5))}</b>, 1 tiếng trước giờ bắt đầu.
            {' '}Mở ở trang <Link to="/my-registrations">Đã đăng ký</Link> → nút “Hiện vé vào cửa”.
          </div>
        )}
        {event.mode === 'online' && (
          <div className="sheet p-3 text-start w-100" style={{ background: 'var(--paper)', fontSize: 14 }}>
            <div><span className="text-ink-2">Nền tảng:</span> {event.online?.platform}</div>
            {event.online?.guide && <div><span className="text-ink-2">Hướng dẫn:</span> {event.online.guide}</div>}
            <div className="mt-2 pt-2 rule-top">Link, Meeting ID và mật khẩu hiện lúc <b className="mono">{formatShort(event.startTime)}</b> khi sự kiện bắt đầu.</div>
          </div>
        )}
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <Button as={Link} to="/my-registrations" variant="primary">Xem sự kiện đã đăng ký</Button>
          <Button as={Link} to="/open" variant="outline-dark">Về danh sách đang mở</Button>
        </div>
      </section>
    );
  }

  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-3 text-ink-2" style={{ fontSize: 14 }}>
        <Link to={`/events/${id}`}>{event.title}</Link> / <span className="fw-semibold text-body">{editing ? 'Sửa thông tin đăng ký' : 'Đăng ký'}</span>
      </nav>
      <PageHeader title={editing ? 'Sửa thông tin đăng ký' : 'Đăng ký tham gia'}
        sub={editing ? `Bạn đã đăng ký lúc ${formatShort(mine.createdAt)}.` : 'Điền thông tin để giữ 1 chỗ trong sự kiện.'} />
      <div className="d-flex flex-wrap gap-4 align-items-start">
        <Form onSubmit={submit} className="sheet sheet-top p-4 d-flex flex-column gap-3" style={{ flex: '999 1 520px', minWidth: 0 }} noValidate>
          {locked && <Alert variant="secondary" className="mb-0">{lockReason}</Alert>}
          {error && <Alert variant="danger" className="mb-0">{error}</Alert>}
          <div className="d-flex flex-wrap gap-3">
            <Form.Group controlId="r-name" style={{ flex: '1 1 220px' }}><Form.Label>Họ tên</Form.Label><Form.Control value={user?.name || ''} readOnly /></Form.Group>
            <Form.Group controlId="r-email" style={{ flex: '1 1 220px' }}><Form.Label>Email</Form.Label><Form.Control value={user?.email || ''} readOnly /></Form.Group>
          </div>
          <Form.Text className="mt-n2">Họ tên và email lấy từ tài khoản, đổi ở <Link to="/profile">Hồ sơ cá nhân</Link>.</Form.Text>
          <fieldset disabled={locked || busy} className="d-flex flex-column gap-3">
            <Form.Group controlId="r-phone">
              <Form.Label>Số điện thoại <span className="text-ink-2">*</span></Form.Label>
              <Form.Control type="tel" inputMode="tel" className="mono" placeholder="0987 654 321" required value={form.phone} onChange={(ev) => setForm({ ...form, phone: ev.target.value })} />
              <Form.Text>10 chữ số, bắt đầu bằng 0. Người tổ chức dùng để liên hệ.</Form.Text>
            </Form.Group>
            <Form.Group controlId="r-note">
              <Form.Label>Ghi chú cho người tổ chức</Form.Label>
              <Form.Control as="textarea" rows={3} maxLength={300} placeholder="Ví dụ: sẽ vào muộn 15 phút" value={form.note} onChange={(ev) => setForm({ ...form, note: ev.target.value })} />
              <Form.Text>Không bắt buộc. <span className="mono">{form.note.length}/300</span> ký tự.</Form.Text>
            </Form.Group>
            <div className="d-flex justify-content-end gap-2 pt-3 rule-top">
              <Button as={Link} to={`/events/${id}`} variant="outline-dark">Huỷ</Button>
              <Button type="submit" variant="primary">{busy ? 'Đang gửi…' : editing ? 'Lưu thay đổi' : 'Xác nhận đăng ký'}</Button>
            </div>
          </fieldset>
        </Form>

        <aside className="sheet p-3 d-flex flex-column gap-3" style={{ flex: '1 1 300px', minWidth: 0 }} aria-label="Sự kiện">
          <div className="d-flex gap-3 align-items-start">
            <DateTile date={event.startTime} />
            <div className="d-flex flex-column gap-1" style={{ minWidth: 0 }}>
              <CategoryLabel name={event.category} />
              <Link to={`/events/${id}`} className="fw-semibold text-decoration-none">{event.title}</Link>
              <StatusTag status={event.status} />
            </div>
          </div>
          <div className="text-ink-2 d-flex flex-column gap-1" style={{ fontSize: 14 }}>
            <span>{weekday(event.startTime)} · <span className="mono">{formatTime(event.startTime)} đến {formatTime(event.endTime)}</span></span>
            <span>{event.mode === 'online' ? `Online · ${event.online?.platform || ''}` : event.location}</span>
            <span>{event.createdBy.name} tổ chức</span>
          </div>
          <SeatBar count={event.registeredCount} capacity={event.capacity} />
          <div className="d-flex flex-column gap-1" style={{ fontSize: 14 }}>
            <span>Mở đăng ký: <b className="mono">{formatShort(event.regOpenAt)}</b></span>
            <span>Đóng đăng ký: <b className="mono">{formatShort(event.regCloseAt)}</b></span>
          </div>
          <p className="mb-0 pt-3 rule-top text-ink-2" style={{ fontSize: 14 }}>Sửa thông tin được đến khi đóng đăng ký; huỷ được trước giờ bắt đầu. Chỉ người tổ chức và admin thấy SĐT và ghi chú của bạn.</p>
        </aside>
      </div>
    </>
  );
}
