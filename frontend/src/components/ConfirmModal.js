// Chủ sở hữu: TV2 (TV1, TV3 dùng lại) — xem docs/phan-cong-nghiep-vu.md
import { Button, Modal } from 'react-bootstrap';

export default function ConfirmModal({ show, title, body, onConfirm, onHide }) {
  return (
    <Modal show={show} onHide={onHide}>
      <Modal.Header closeButton><Modal.Title>{title}</Modal.Title></Modal.Header>
      <Modal.Body>{body}</Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>Huỷ</Button>
        <Button variant="danger" onClick={onConfirm}>Xác nhận</Button>
      </Modal.Footer>
    </Modal>
  );
}
