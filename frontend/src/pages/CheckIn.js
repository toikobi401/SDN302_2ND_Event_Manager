// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Soát vé (canvas 16, 18; BR-54): người tạo và ban tổ chức. Mở từ QR thì ?code= có sẵn và kiểm tra ngay.
// Kiểm tra (xem trước) không ghi gì; bấm "Xác nhận vào cửa" mới ghi giờ vào. Giờ mở/đóng soát vé do backend quyết định.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api';
import { formatShort, formatTime, weekday } from '../dateUtils';

const phoneView = (p) => (p || '').replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
const BAND = {
  ok: { background: 'var(--surface)', color: 'var(--ink)', border: '2px solid var(--ink)' },
  bad: { background: '#FBEDEA', color: 'var(--danger)', border: '2px solid var(--accent)' },
  wait: { background: 'var(--surface)', color: 'var(--ink-2)', border: '1px solid var(--rule-strong)' },
};

export default function CheckIn() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const [info, setInfo] = useState(null); // { event, opensAt, registered, checkedIn }
  const [fatal, setFatal] = useState('');
  const [code, setCode] = useState(params.get('code') || '');
  const [result, setResult] = useState(null); // { kind, title, text, ticket }
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    api.get(`/events/${id}/checkin`).then(({ data }) => setInfo(data), (err) => setFatal(errMsg(err)));
  }, [id]);

  const check = useCallback(async (raw) => {
    if (!raw.trim()) return;
    setBusy(true);
    try {
      const { data } = await api.get(`/events/${id}/checkin/${encodeURIComponent(raw.trim())}`);
      setInfo((i) => i && { ...i, registered: data.registered, checkedIn: data.checkedIn });
      const t = data.ticket, now = new Date();
      if (t.checkedInAt) setResult({ kind: 'bad', title: 'Vé đã dùng', text: `Vào lúc ${formatTime(t.checkedInAt)} · người soát: ${t.checkedInBy?.name || '—'}. Không cho vào lần hai.`, ticket: t });
      else if (info && now >= new Date(info.event.endTime)) setResult({ kind: 'wait', title: 'Sự kiện đã kết thúc', text: 'Không soát vé được nữa.', ticket: t });
      else if (info && now < new Date(info.opensAt)) setResult({ kind: 'wait', title: 'Chưa tới giờ soát vé', text: `Mở lúc ${formatShort(info.opensAt)}. Thông tin vé vẫn xem được.`, ticket: t });
      else setResult({ kind: 'ok', title: 'Vé hợp lệ', text: 'Chưa vào cửa. Kiểm tra tên rồi bấm xác nhận.', ticket: t, canConfirm: true });
    } catch (err) {
      setResult({ kind: 'bad', title: err.response?.status === 404 ? 'Vé không hợp lệ' : 'Không kiểm tra được', text: errMsg(err) });
    } finally { setBusy(false); }
  }, [id, info]);

  // Mở từ QR: kiểm tra ngay khi đã biết khung giờ soát vé
  const fromQr = useRef(params.get('code'));
  useEffect(() => {
    if (info && fromQr.current) { check(fromQr.current); fromQr.current = null; }
  }, [info, check]);

  const confirm = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/events/${id}/checkin`, { code: result.ticket.code });
      setInfo((i) => ({ ...i, registered: data.registered, checkedIn: data.checkedIn }));
      setResult({ kind: 'ok', title: 'Đã cho vào cửa', text: `Lúc ${formatTime(data.ticket.checkedInAt)} · người soát: ${data.ticket.checkedInBy?.name || '—'}`, ticket: data.ticket, done: true });
    } catch (err) {
      setResult((r) => ({ ...r, kind: 'bad', title: err.response?.status === 409 ? 'Vé đã dùng' : 'Không xác nhận được', text: errMsg(err), canConfirm: false }));
    } finally { setBusy(false); }
  };

  const next = () => {
    setResult(null); setCode('');
    if (params.get('code')) setParams({}, { replace: true });
    input.current?.focus();
  };

  if (fatal) {
    return (
      <section role="alert" className="sheet sheet-top p-4 mx-auto my-5 text-center d-flex flex-column align-items-center gap-3" style={{ maxWidth: 520 }}>
        <h1 className="mb-0" style={{ fontSize: 25, fontWeight: 700 }}>Không mở được trang soát vé</h1>
        <p className="mb-0 text-ink-2">{fatal}</p>
        <Button as={Link} to="/my-schedule" variant="primary">Về Lịch của tôi</Button>
      </section>
    );
  }
  if (!info) return <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>;

  const e = info.event, t = result?.ticket;
  return (
    <div className="mx-auto d-flex flex-column gap-3" style={{ maxWidth: 560 }}>
      <header className="sheet sheet-top p-3 d-flex justify-content-between align-items-center gap-3">
        <div style={{ minWidth: 0 }}>
          <span className="cap">Soát vé</span>
          <h1 className="mb-0 text-truncate" style={{ fontSize: 20, fontWeight: 600 }}>{e.title}</h1>
          <div className="text-ink-2" style={{ fontSize: 14 }}>{weekday(e.startTime)} · <span className="mono">{formatShort(e.startTime)} – {formatTime(e.endTime)}</span> · {e.location}</div>
        </div>
        <div className="text-end" style={{ flex: '0 0 auto' }}>
          <span className="mono" style={{ fontSize: 25, fontWeight: 600 }}>{info.checkedIn}</span>
          <span className="text-ink-2" style={{ fontSize: 14 }}> / {info.registered} đã vào</span>
        </div>
      </header>

      <Form className="sheet p-3 d-flex flex-column gap-2" onSubmit={(ev) => { ev.preventDefault(); check(code); }}>
        <Form.Group controlId="ci-code">
          <Form.Label>Mã vé</Form.Label>
          <div className="d-flex gap-2">
            <Form.Control ref={input} className="mono" value={code} onChange={(ev) => setCode(ev.target.value)} placeholder="XXXX-XXXX"
              autoComplete="off" autoCapitalize="characters" spellCheck={false} style={{ fontSize: 20, letterSpacing: '0.06em' }} />
            <Button type="submit" variant="primary" className="text-nowrap" disabled={busy || !code.trim()} style={{ minHeight: 44 }}>Kiểm tra</Button>
          </div>
        </Form.Group>
        <Form.Text>Quét QR trên vé bằng camera điện thoại sẽ mở thẳng trang này với mã điền sẵn. Soát từ <span className="mono">{formatShort(info.opensAt)}</span> đến <span className="mono">{formatShort(e.endTime)}</span>.</Form.Text>
      </Form>

      {result && (
        <>
          <div role={result.kind === 'bad' ? 'alert' : 'status'} className="p-3 d-flex flex-column gap-1" style={{ ...BAND[result.kind], borderRadius: 'var(--r)' }}>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{result.kind === 'ok' ? '✓ ' : ''}{result.title}</span>
            <span style={{ fontSize: 14 }}>{result.text}</span>
          </div>
          {t && (
            <section aria-label="Thông tin vé" className="sheet px-3">
              <dl className="mb-0" style={{ display: 'grid', gridTemplateColumns: '120px 1fr', fontSize: 14 }}>
                <dt className="py-2 text-ink-2 fw-normal" style={{ borderBottom: '1px solid var(--rule)' }}>Mã vào cửa</dt>
                <dd className="py-2 mb-0 mono" style={{ borderBottom: '1px solid var(--rule)', fontSize: 25, fontWeight: 600, letterSpacing: '0.06em' }}>{t.code}</dd>
                <dt className="py-2 text-ink-2 fw-normal" style={{ borderBottom: '1px solid var(--rule)' }}>Người tham gia</dt>
                <dd className="py-2 mb-0" style={{ borderBottom: '1px solid var(--rule)', fontSize: 20, fontWeight: 600 }}>{t.name}</dd>
                <dt className="py-2 text-ink-2 fw-normal" style={{ borderBottom: '1px solid var(--rule)' }}>Số điện thoại</dt>
                <dd className="py-2 mb-0" style={{ borderBottom: '1px solid var(--rule)' }}><a className="mono" href={`tel:${t.phone}`}>{phoneView(t.phone)}</a></dd>
                <dt className="py-2 text-ink-2 fw-normal" style={{ borderBottom: '1px solid var(--rule)' }}>Sự kiện</dt>
                <dd className="py-2 mb-0" style={{ borderBottom: '1px solid var(--rule)' }}><b>{e.title}</b><br /><span className="text-ink-2">{weekday(e.startTime)} · <span className="mono">{formatTime(e.startTime)} – {formatTime(e.endTime)}</span> · {e.location}</span></dd>
                <dt className="py-2 text-ink-2 fw-normal">Ghế</dt>
                <dd className="py-2 mb-0 mono">{t.seat}</dd>
              </dl>
            </section>
          )}
          <div className="d-flex flex-column gap-2">
            {result.canConfirm && <Button variant="primary" onClick={confirm} disabled={busy} style={{ minHeight: 52, fontSize: 16 }}>Xác nhận vào cửa</Button>}
            <Button variant="outline-dark" onClick={next} style={{ minHeight: 48 }}>{result.done ? 'Soát vé tiếp' : 'Nhập mã khác'}</Button>
          </div>
        </>
      )}
      {!result && <Alert variant="light" className="mb-0 text-ink-2" style={{ fontSize: 14 }}>Chỉ người tạo sự kiện và ban tổ chức soát vé. Mỗi vé chỉ vào cửa một lần.</Alert>}
      <Link to={`/events/${id}/participants`} className="text-center" style={{ fontSize: 14 }}>Xem danh sách người tham gia</Link>
    </div>
  );
}
