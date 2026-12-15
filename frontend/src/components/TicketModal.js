// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Hộp thoại "Vé vào cửa" (canvas 17, BR-53): mã QR và mã vé chỉ hiện từ 1 tiếng trước giờ bắt đầu.
// Mỗi lần mở đều tải lại vé, vì backend chỉ trả mã khi đã tới giờ (trang có thể mở từ trước đó).
import { useEffect, useState } from 'react';
import { Alert, Button, Modal, Spinner } from 'react-bootstrap';
import api, { assetUrl, errMsg } from '../api';
import { formatShort, formatTime, weekday } from '../dateUtils';

export default function TicketModal({ eventId, onHide }) {
  const [row, setRow] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!eventId) return undefined;
    let alive = true;
    setRow(null); setError('');
    api.get('/registrations/mine').then(({ data }) => {
      if (!alive) return;
      const found = data.find((x) => String(x.event._id) === String(eventId));
      if (found) setRow(found); else setError('Không tìm thấy lượt đăng ký của bạn cho sự kiện này.');
    }, (err) => alive && setError(errMsg(err)));
    return () => { alive = false; };
  }, [eventId]);

  const r = row?.registration, e = row?.event;
  const ended = !!e && new Date() >= new Date(e.endTime);
  return (
    <Modal show={!!eventId} onHide={onHide} centered aria-labelledby="ticket-title">
      <Modal.Header closeButton>
        <div>
          <span className="cap">Vé vào cửa</span>
          <Modal.Title id="ticket-title" as="h2" style={{ fontSize: 20, fontWeight: 600 }}>{e ? e.title : 'Đang tải…'}</Modal.Title>
          {e && <div className="text-ink-2" style={{ fontSize: 14 }}>{weekday(e.startTime)} · <span className="mono">{formatShort(e.startTime)} – {formatTime(e.endTime)}</span> · {e.location}</div>}
        </div>
      </Modal.Header>
      <Modal.Body className="d-flex flex-column gap-3">
        {error && <Alert variant="danger" className="mb-0">{error}</Alert>}
        {!row && !error && <div className="py-4 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>}
        {r && (ended ? (
          <div className="text-center py-4 d-flex flex-column gap-2">
            <span className="fw-semibold">Sự kiện đã kết thúc</span>
            <span className="text-ink-2" style={{ fontSize: 14 }}>Vé hết hiệu lực từ <span className="mono">{formatShort(e.endTime)}</span>.{r.checkedInAt && <> Bạn đã vào cửa lúc <span className="mono">{formatTime(r.checkedInAt)}</span>.</>}</span>
          </div>
        ) : r.ticketCode ? (
          <>
            <div className="d-flex flex-column align-items-center gap-2 py-2 rule-top" style={{ borderBottom: '1px solid var(--rule)' }}>
              <img src={assetUrl(r.qrPath)} alt={`Mã QR vé ${r.ticketCode}`} width={240} height={240}
                style={{ background: '#fff', border: '1px solid var(--rule)', borderRadius: 'var(--r)', opacity: r.checkedInAt ? 0.35 : 1 }} />
              <span className="mono" style={{ fontSize: 32, fontWeight: 600, letterSpacing: '0.06em' }}>{r.ticketCode}</span>
              <span className="cap cap-ink">{r.checkedInAt ? `✓ Đã vào cửa lúc ${formatTime(r.checkedInAt)}` : 'Chưa vào cửa'}</span>
            </div>
            <p className="mb-0 text-ink-2" style={{ fontSize: 14 }}>
              {r.checkedInAt ? 'Vé đã dùng. Nếu ra ngoài, báo ban tổ chức để được vào lại.'
                : 'Đưa mã QR cho ban tổ chức quét, hoặc đọc mã vé để họ nhập tay. Mỗi vé chỉ vào cửa một lần. Tăng độ sáng màn hình nếu quét khó.'}
            </p>
          </>
        ) : (
          <div className="text-center py-4 d-flex flex-column gap-2">
            <span className="fw-semibold">Vé chưa hiện</span>
            <span className="text-ink-2" style={{ fontSize: 14 }}>
              Mã QR và mã vé hiện lúc <b className="mono text-body">{formatShort(r.ticketOpensAt)}</b>, 1 tiếng trước giờ bắt đầu, cùng lúc ban tổ chức mở soát vé.
            </span>
          </div>
        ))}
      </Modal.Body>
      <Modal.Footer><Button variant="outline-dark" onClick={onHide}>Đóng</Button></Modal.Footer>
    </Modal>
  );
}
