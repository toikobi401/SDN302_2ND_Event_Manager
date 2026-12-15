// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api';
import EventList from '../components/EventList';

export default function Events() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/events');
      setEvents(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h3>Sự kiện</h3>
        <Button as={Link} to="/events/new">Tạo sự kiện</Button>
      </div>
      {error && <Alert variant="danger">{error}</Alert>}
      {loading ? <Spinner animation="border" /> : <EventList events={events} onChanged={load} />}
    </>
  );
}
