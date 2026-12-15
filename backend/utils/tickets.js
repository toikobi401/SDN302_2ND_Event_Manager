// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Vé vào cửa (BR-53): mã ngẫu nhiên + ảnh QR chứa link soát vé.
// Ảnh nằm ở backend/qrs/<event-id>/<tên ngẫu nhiên>.png (gitignore), DB lưu đường dẫn '/qrs/<event-id>/<tên>.png'.
// Tên file là chuỗi ngẫu nhiên 128 bit, tách khỏi mã vé 8 ký tự: /qrs phục vụ công khai nên tên file không được
// cho phép dò ra mã vé (mã vé chỉ dùng ở trang soát vé, luôn cần đăng nhập và quyền ban tổ chức).
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { FRONTEND_ORIGIN } = require('../constants/auth');

const QR_DIR = process.env.QR_DIR || path.join(__dirname, '..', 'qrs'); // test đặt QR_DIR ra thư mục tạm
// BR-53, BR-54: vé hiện cho chủ vé và ban tổ chức bắt đầu soát từ 1 tiếng trước giờ bắt đầu
const TICKET_OPEN_MS = 60 * 60 * 1000;
const ticketOpensAt = (event) => new Date(new Date(event.startTime) - TICKET_OPEN_MS);
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // bỏ 0 O 1 I L cho khỏi đọc nhầm
const idOf = (x) => String(x?._id || x);

const newCode = () => Array.from({ length: 8 }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join('');
// Người soát gõ tay: không phân biệt hoa thường, bỏ dấu gạch và khoảng trắng
const normalizeCode = (s) => String(s ?? '').toUpperCase().replace(/[\s-]/g, '');
const formatCode = (c) => (c ? `${c.slice(0, 4)}-${c.slice(4)}` : null);
const checkinUrl = (eventId, code) => `${FRONTEND_ORIGIN}/events/${eventId}/checkin?code=${formatCode(code)}`;

// Bảo đảm lượt đăng ký (document) có mã vé và ảnh QR trên đĩa; gọi lại nhiều lần không sao.
async function issueTicket(reg) {
  const eventId = idOf(reg.event);
  for (let i = 0; !reg.ticketCode; i++) {
    reg.ticketCode = newCode();
    try {
      await reg.save();
    } catch (err) {
      if (err.code !== 11000 || !err.keyPattern?.ticketCode || i > 5) throw err;
      reg.ticketCode = undefined; // trùng mã (rất hiếm): sinh mã khác
    }
  }
  const name = reg.qrPath?.startsWith(`/qrs/${eventId}/`) ? path.basename(reg.qrPath) : `${crypto.randomBytes(16).toString('base64url')}.png`;
  const qrPath = `/qrs/${eventId}/${name}`;
  const file = path.join(QR_DIR, eventId, name);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await QRCode.toFile(file, checkinUrl(eventId, reg.ticketCode), { width: 320, margin: 1 });
  }
  if (reg.qrPath !== qrPath) { reg.qrPath = qrPath; await reg.save(); }
  return reg;
}

// Chỉ xoá file nằm trong QR_DIR (không tin đường dẫn lưu trong DB)
function removeTicketQr(qrPath) {
  if (!qrPath) return;
  const parts = qrPath.split('/').filter(Boolean);
  if (parts.length !== 3 || parts[0] !== 'qrs') return;
  fs.rm(path.join(QR_DIR, path.basename(parts[1]), path.basename(parts[2])), { force: true }, () => {});
}
const removeEventQrs = (eventId) => fs.rm(path.join(QR_DIR, path.basename(String(eventId))), { recursive: true, force: true }, () => {});

module.exports = { TICKET_OPEN_MS, ticketOpensAt, QR_DIR, newCode, normalizeCode, formatCode, checkinUrl, issueTicket, removeTicketQr, removeEventQrs };
