// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
import { useCallback, useEffect, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import api, { errMsg } from '../api';
import EventList from '../components/EventList';

export default function MySchedule() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/events/mine');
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
      <h3>Lịch của tôi</h3>
      {error && <Alert variant="danger">{error}</Alert>}
      {loading ? <Spinner animation="border" /> : <EventList events={events} onChanged={load} />}
    </>
  );
}
