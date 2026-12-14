const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Vui lòng nhập tên'], trim: true },
    email: {
      type: String,
      required: [true, 'Vui lòng nhập email'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: [true, 'Vui lòng nhập mật khẩu'], select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    // null = đang hoạt động; có giá trị = bị khoá từ thời điểm đó (xoá được sau 30 ngày)
    lockedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
