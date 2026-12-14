const express = require('express');

const app = express();
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/users', require('./routes/users'));

app.use((req, res) => res.status(404).json({ message: 'Không tìm thấy' }));

// Express 5 tự chuyển lỗi của handler async vào đây
app.use((err, req, res, next) => {
  if (err.name === 'CastError') return res.status(404).json({ message: 'Không tìm thấy' });
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: Object.values(err.errors)[0].message });
  }
  if (err.code === 11000) return res.status(409).json({ message: 'Email đã được sử dụng' });
  if (err.status) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Lỗi máy chủ' });
});

module.exports = app;
