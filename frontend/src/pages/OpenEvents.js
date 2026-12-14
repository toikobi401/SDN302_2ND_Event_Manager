// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { errMsg } from '../api';
import { getCategories, getOpenEvents } from '../mocks/api';
import { CategoryLabel, Cover, SeatBar, Tag } from '../components/EventBits';
import PageHeader from '../components/PageHeader';
import { formatShort, formatTime, weekday } from '../dateUtils';

export default function OpenEvents() {
  const { user } = useAuth();
  const [filter, setFilter] = useState({ q: '', category: '', mode: '' });
  const [categories, setCategories] = useState([]);
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    // TODO(TV1): GET /api/public/categories
    getCategories().then(setCategories);
  }, []);
  useEffect(() => {
    // TODO(TV1): GET /api/public/events/open?q=&category=&mode= (BR-39)
    getOpenEvents(filter).then(setEvents, (err) => setError(errMsg(err)));
  }, [filter]);

  const set = (k) => (e) => setFilter({ ...filter, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Sự kiện đang mở đăng ký" sub={events && `${events.length} sự kiện đang nhận đăng ký, xếp theo thời điểm đóng đăng ký gần nhất.`} />
      <Form role="search" className="sheet p-3 d-flex flex-wrap gap-3 align-items-end mb-4" onSubmit={(e) => e.preventDefault()}>
        <Form.Group controlId="open-q" style={{ flex: '3 1 280px' }}><Form.Label>Tìm sự kiện</Form.Label><Form.Control type="search" placeholder="Nhập tên sự kiện" value={filter.q} onChange={set('q')} /></Form.Group>
        <Form.Group controlId="open-cat" style={{ flex: '1 1 180px' }}><Form.Label>Danh mục</Form.Label>
          <Form.Select value={filter.category} onChange={set('category')}><option value="">Tất cả danh mục</option>{categories.map((c) => <option key={c.name}>{c.name}</option>)}</Form.Select></Form.Group>
        <Form.Group controlId="open-mode" style={{ flex: '1 1 180px' }}><Form.Label>Hình thức</Form.Label>
          <Form.Select value={filter.mode} onChange={set('mode')}><option value="">Tất cả</option><option value="offline">Trực tiếp</option><option value="online">Online</option></Form.Select></Form.Group>
      </Form>
      {error && <Alert variant="danger">{error}</Alert>}
      {!events ? <Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner>
        : events.length === 0 ? <p className="text-ink-2">Không có sự kiện nào khớp bộ lọc.</p> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
            {events.map((e) => {
              const mine = e.createdBy._id === user?._id;
              return (
                <article key={e._id} className="sheet d-flex flex-column" style={{ overflow: 'hidden' }}>
                  <Cover event={e} />
                  <div className="p-3 d-flex flex-column gap-2 flex-grow-1">
                    <CategoryLabel name={e.category} />
                    <h2 className="mb-0" style={{ fontSize: 20, fontWeight: 600 }}><Link to={`/events/${e._id}`} className="text-decoration-none">{e.title}</Link></h2>
                    <div className="meta">
                      <span>{weekday(e.startTime)} · <span className="mono">{formatTime(e.startTime)}</span> đến <span className="mono">{formatTime(e.endTime)}</span></span>
                      <span className="sep">/</span>
                      <span>{e.mode === 'online' ? `Online · ${e.online.platform}` : e.location}</span>
                    </div>
                    <SeatBar count={e.registeredCount} capacity={e.capacity} />
                    <span className="text-ink-2" style={{ fontSize: 14 }}>Đóng đăng ký: <span className="mono">{formatShort(e.regCloseAt)}</span></span>
                    <div className="mt-auto pt-2 d-flex flex-wrap align-items-center justify-content-end gap-2">
                      {mine ? <Tag tone="ink">Bạn tổ chức</Tag> : e.isRegistered && <Tag tone="ink">✓ Đã đăng ký</Tag>}
                      <Button variant="outline-dark" as={Link} to={`/events/${e._id}`}>Xem chi tiết</Button>
                      {!mine && !e.isRegistered && user?.role !== 'admin' && <Button variant="primary" as={Link} to={`/events/${e._id}/register`}>Đăng ký</Button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      <p className="mt-4 mb-0 text-ink-2" style={{ fontSize: 14 }}>Sự kiện chưa mở đăng ký, hết chỗ, đã đóng đăng ký hoặc đã bắt đầu không hiện ở đây. Khách chưa đăng nhập vẫn xem được trang này.</p>
    </>
  );
}
