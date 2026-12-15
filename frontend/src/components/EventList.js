// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
import { Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { formatTime, groupByDay } from '../dateUtils';

const CATEGORY_COLORS = {
  'Hội thảo': '#3E4C7A',
  Workshop: '#74405C',
  'Thể thao': '#5E6B33',
  'Nghệ thuật': '#A6751E',
  'Tình nguyện': '#8A5A3B',
  Khác: '#5C6470',
};

export default function EventList({ events = [], onChanged }) {
  const { user } = useAuth();
  void onChanged;
  if (!events.length) return <p className="text-muted">Chưa có sự kiện.</p>;

  return (
    <div className="event-list">
      {groupByDay(events).map((group) => {
        const date = new Date(group.events[0].startTime);
        const today = date.toDateString() === new Date().toDateString();
        const isSunday = date.getDay() === 0;
        const weekday = date.toLocaleDateString('vi-VN', { weekday: 'long' });
        const month = date.toLocaleDateString('vi-VN', { month: 'long' });

        return (
          <section key={group.day}>
            <div className="event-day">
              <div className={`date-block${today || isSunday ? ' is-accent' : ''}`}>
                <span className="date-block__number">{String(date.getDate()).padStart(2, '0')}</span>
                <span className="date-block__meta">{weekday}<br />{month}</span>
              </div>
            </div>
            {group.events.map((event) => (
              <article key={event._id} className="event-row">
                <time className="event-time" dateTime={event.startTime}>
                  {formatTime(event.startTime)}
                  <small>{formatTime(event.endTime)}</small>
                </time>
                <div className="event-content">
                  <div className="event-category">
                    <span
                      className="event-category__mark"
                      style={{ '--category-color': CATEGORY_COLORS[event.category] || CATEGORY_COLORS.Khác }}
                    />
                    {event.category || 'Khác'}
                  </div>
                  <h4 className="event-title">
                    <Link to={`/events/${event._id}`}>{event.title}</Link>
                  </h4>
                  {event.description && <p className="event-description">{event.description}</p>}
                  <div className="event-meta">
                    {event.createdBy?.name} · {event.registeredCount}/{event.capacity} người
                  </div>
                </div>
                {(user?.role === 'admin' || event.createdBy?._id === user?._id) && (
                  <Button
                    as={Link}
                    to={`/events/${event._id}/edit`}
                    size="sm"
                    variant="outline-primary"
                    className="event-action"
                  >
                    Sửa sự kiện
                  </Button>
                )}
              </article>
            ))}
          </section>
        );
      })}
    </div>
  );
}
