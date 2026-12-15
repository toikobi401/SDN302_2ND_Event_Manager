const path = require('path');
const express = require('express');
const cors = require('cors');
const { removeUpload } = require('./middleware/upload');
const { FRONTEND_ORIGIN } = require('./constants/auth');

const app = express();
// BR-08: cho phép cookie refresh từ đúng frontend, không dùng origin '*'.
app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use(express.json());
// Ảnh bìa đã upload (BR-10); DB lưu đường dẫn '/uploads/<tên file>'
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), { dotfiles: 'deny', index: false }));
// Ảnh QR của vé (BR-53); DB lưu '/qrs/<event-id>/<tên>.png', tên ngẫu nhiên 128 bit nên không đoán hay dò ra mã vé.
app.use('/qrs', express.static(require('./utils/tickets').QR_DIR, {
  dotfiles: 'deny', index: false, setHeaders: (res) => res.set('Cache-Control', 'private, no-store'),
}));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/users', require('./routes/users'));
app.use('/api/registrations', require('./routes/registrations'));
app.use('/api/public', require('./routes/public'));

app.use((req, res) => res.status(404).json({ message: 'Không tìm thấy' }));

// Express 5 tự chuyển lỗi của handler async vào đây
function errorHandler(err, req, res, next) {
  // Request lỗi thì không giữ ảnh vừa upload (tránh file mồ côi trong /uploads)
  if (req.file) removeUpload(req.file.filename);
  if (err.name === 'CastError') return res.status(404).json({ message: 'Không tìm thấy' });
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors)[0].message });
  }
  if (err.code === 11000) {
    const keys = Object.keys(err.keyPattern || {});
    const message = keys.includes('email') ? 'Email đã được sử dụng' : keys.includes('event') ? 'Bạn đã đăng ký sự kiện này' : 'Dữ liệu bị trùng';
    return res.status(409).json({ message });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Ảnh bìa tối đa 2 MB' : 'Chỉ gửi một ảnh bìa, trong trường "cover"' });
  }
  if (err.status) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Lỗi máy chủ' });
}
app.use(errorHandler);

module.exports = app;
module.exports.errorHandler = errorHandler;
