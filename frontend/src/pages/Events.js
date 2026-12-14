// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Trang "Sự kiện" (lịch chung, BR-39): 2 chế độ Chi tiết (mặc định) / Lịch. MySchedule dùng lại SchedulePage.
import { useEffect, useState } from 'react';
import { Alert, Button, ButtonGroup, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { errMsg } from '../api';
import { listEvents } from '../mocks/api';
import PageHeader from '../components/PageHeader';
import EventList from '../components/EventList';
import EventCalendar from '../components/EventCalendar';

export function SchedulePage({ title, sub, load }) {
  const [view, setView] = useState('detail');
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    load().then((list) => alive && setEvents(list), (err) => alive && setError(errMsg(err)));
    return () => { alive = false; };
  }, [load, tick]);
  const reload = () => setTick((t) => t + 1);

  return (
    <>
      <PageHeader title={title} sub={sub}>
        <Button as={Link} to="/events/new" variant="primary">Tạo sự kiện</Button>
      </PageHeader>
      <ButtonGroup aria-label="Chế độ xem">
        {[['detail', 'Chi tiết'], ['calendar', 'Lịch']].map(([v, label]) => (
          <Button key={v} variant={view === v ? 'dark' : 'outline-dark'} aria-pressed={view === v} onClick={() => setView(v)}>{label}</Button>
        ))}
      </ButtonGroup>
      {error && <Alert variant="danger" className="mt-3">{error}</Alert>}
      {!events && !error && <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>}
      {events && (view === 'detail' ? <EventList events={events} onChanged={reload} /> : <EventCalendar events={events} onChanged={reload} />)}
    </>
  );
}

// TODO(TV3): api.get('/events').then((r) => r.data) — endpoint của TV2, trả sự kiện theo toEventJSON
const loadAll = () => listEvents();

export default function Events() {
  return <SchedulePage title="Sự kiện" sub="Tất cả sự kiện, xếp theo giờ bắt đầu." load={loadAll} />;
}
