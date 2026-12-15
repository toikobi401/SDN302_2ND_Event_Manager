// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
import { Button, Card, Col, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function EventList({ events = [], onChanged }) {
  const { user } = useAuth();
  void onChanged;
  if (!events.length) return <p className="text-muted">Chưa có sự kiện.</p>;

  return (
    <Row className="g-3">
      {events.map((event) => (
        <Col key={event._id} md={6} lg={4}>
          <Card>
            <Card.Body>
              <Card.Title>{event.title}</Card.Title>
              <Card.Text>{event.description || 'Không có mô tả'}</Card.Text>
              <div className="text-muted small">
                {new Date(event.startTime).toLocaleString('vi-VN')}
              </div>
              <div className="text-muted small">
                {event.createdBy?.name} · {event.registeredCount}/{event.capacity} người
              </div>
              {(user?.role === 'admin' || event.createdBy?._id === user?._id) && (
                <Button
                  as={Link}
                  to={`/events/${event._id}/edit`}
                  size="sm"
                  variant="outline-primary"
                  className="mt-3"
                >
                  Sửa sự kiện
                </Button>
              )}
            </Card.Body>
          </Card>
        </Col>
      ))}
    </Row>
  );
}
