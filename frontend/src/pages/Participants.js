// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Người tham gia (BR-37): chỉ người tạo và admin; người khác → màn hình không có quyền (API 403).
import { useEffect, useState } from 'react';
import { Alert, Button, Spinner, Table } from 'react-bootstrap';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { formatShort, formatTime, weekday } from '../dateUtils';
import { DateTile, StatusTag } from '../components/EventBits';
import { initials } from '../components/AppNav';
import PageHeader from '../components/PageHeader';

const phoneView = (p) => p.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');

export default function Participants() {
  const { id } = useParams();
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
        <p className="mb-0 text-ink-2">Chỉ người tạo sự kiện và admin xem được danh sách người tham gia.</p>
        <Button as={Link} to="/events" variant="primary">Về trang Sự kiện</Button>
      </section>
    );
  }
  if (error) return <Alert variant="danger">{error.message}</Alert>;
  if (!data) return <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>;

  const { event: e, participants } = data;
  return (
    <>
      <nav aria-label="Đường dẫn" className="mb-3 text-ink-2" style={{ fontSize: 14 }}>
        <Link to="/events">Sự kiện</Link> / <Link to={`/events/${e._id}`}>{e.title}</Link> / <span className="fw-semibold text-body">Người tham gia</span>
      </nav>
      <PageHeader title="Người tham gia" sub="Chỉ người tạo sự kiện và admin xem được trang này, kể cả SĐT và ghi chú.">
        <Button as={Link} to="/events" variant="outline-dark">Quay lại</Button>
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
          <span className="text-ink-2" style={{ fontSize: 13 }}>Theo thứ tự đăng ký</span>
        </div>
        {!participants.length ? <p className="text-ink-2 text-center py-4 mb-0">Chưa có ai tham gia.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <Table style={{ minWidth: 820 }}>
              <thead><tr><th style={{ width: '6%' }}>STT</th><th style={{ width: '24%' }}>Họ tên</th><th style={{ width: '22%' }}>Email</th><th style={{ width: '15%' }}>Số điện thoại</th><th style={{ width: '19%' }}>Ghi chú</th><th style={{ width: '14%' }}>Đăng ký lúc</th></tr></thead>
              <tbody>
                {participants.map((p, i) => (
                  <tr key={p._id}>
                    <td className="mono text-ink-2">{i + 1}</td>
                    <td><span className="d-inline-flex align-items-center gap-2"><span className="avatar">{initials(p.name)}</span><span className="fw-semibold">{p.name}</span></span></td>
                    <td>{p.email ? <a href={`mailto:${p.email}`}>{p.email}</a> : <span className="text-ink-2">—</span>}</td>
                    <td><a className="mono" href={`tel:${p.phone}`}>{phoneView(p.phone)}</a></td>
                    <td className={p.note ? '' : 'text-ink-2'}>{p.note || 'Không có'}</td>
                    <td className="mono text-ink-2">{formatShort(p.registeredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </section>
    </>
  );
}
