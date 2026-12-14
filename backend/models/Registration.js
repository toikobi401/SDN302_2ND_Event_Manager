// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// BR-38: mỗi lượt đăng ký là một document; createdAt = thời điểm đăng ký.
// Quy tắc ai/lúc nào được đăng ký (BR-31, BR-34…36) kiểm tra ở controller.
const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // BR-32: 10 chữ số, bắt đầu bằng 0; cho phép người dùng gõ kèm dấu cách / chấm / gạch
    phone: {
      type: String,
      required: [true, 'Vui lòng nhập số điện thoại'],
      set: (v) => (typeof v === 'string' ? v.replace(/[\s.-]/g, '') : v),
      match: [/^0\d{9}$/, 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0'],
    },
    note: { type: String, trim: true, default: '', maxlength: [300, 'Ghi chú tối đa 300 ký tự'] },
  },
  { timestamps: true }
);

// Mỗi user một lượt cho mỗi sự kiện (BR-31); trùng → 409 qua error handler
registrationSchema.index({ event: 1, user: 1 }, { unique: true });
registrationSchema.index({ user: 1 }); // "Sự kiện đã đăng ký", "Lịch của tôi"

module.exports = mongoose.model('Registration', registrationSchema);
