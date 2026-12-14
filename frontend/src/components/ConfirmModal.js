// Chủ sở hữu: TV2 (TV1, TV3 dùng lại) — xem docs/phan-cong-nghiep-vu.md
// BR-48: hỏi xác nhận, nêu rõ hậu quả; nút ghi đúng hành động.
import { useState } from 'react';
import { Alert, Button, Modal } from 'react-bootstrap';
import { errMsg } from '../api';

export default function ConfirmModal({ show, title, body, confirmLabel, onConfirm, onHide }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => { setError(''); onHide(); };
  const run = async () => {
    setBusy(true); setError('');
    try { await onConfirm(); close(); } catch (err) { setError(errMsg(err)); } finally { setBusy(false); }
  };
  return (
    <Modal show={show} onHide={close} centered>
      <Modal.Header closeButton><Modal.Title as="h2" style={{ fontSize: 20, fontWeight: 600 }}>{title}</Modal.Title></Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        <p className="mb-0">{body}</p>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-dark" onClick={close} disabled={busy}>Không</Button>
        <Button variant="outline-danger" onClick={run} disabled={busy}>{confirmLabel}</Button>
      </Modal.Footer>
    </Modal>
  );
}
