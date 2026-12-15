// Chủ sở hữu: TV2 — xem docs/phan-cong-nghiep-vu.md
// Chỉ kiểm tra ràng buộc không phụ thuộc "now" (BR-10, BR-17, BR-19).
// Quy tắc theo thời điểm hiện tại (BR-20…26) nằm ở controller, để dữ liệu sự kiện đã qua vẫn hợp lệ.
const mongoose = require('mongoose');
const { CATEGORY_NAMES, PLATFORMS } = require('../constants/categories');

const isOnline = function () { return this.mode === 'online'; };
const isOffline = function () { return this.mode === 'offline'; };

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Vui lòng nhập tên sự kiện'], trim: true },
    description: { type: String, default: '' },
    category: {
      type: String,
      required: [true, 'Vui lòng chọn danh mục'],
      enum: { values: CATEGORY_NAMES, message: 'Danh mục không hợp lệ' },
    },
    startTime: { type: Date, required: [true, 'Vui lòng nhập thời gian bắt đầu'] },
    endTime: {
      type: Date,
      required: [true, 'Vui lòng nhập thời gian kết thúc'],
      validate: { validator(v) { return !this.startTime || v > this.startTime; }, message: 'Thời gian kết thúc phải sau thời gian bắt đầu' },
    },
    // BR-19, BR-50: Mở ĐK < Đóng ĐK < Bắt đầu (không được bằng)
    regOpenAt: { type: Date, required: [true, 'Vui lòng nhập thời điểm mở đăng ký'] },
    regCloseAt: {
      type: Date,
      required: [true, 'Vui lòng nhập thời điểm đóng đăng ký'],
      validate: [
        { validator(v) { return !this.regOpenAt || v > this.regOpenAt; }, message: 'Thời điểm đóng đăng ký phải sau thời điểm mở đăng ký' },
        { validator(v) { return !this.startTime || v < this.startTime; }, message: 'Đăng ký phải đóng trước giờ bắt đầu sự kiện' },
      ],
    },
    mode: { type: String, enum: { values: ['offline', 'online'], message: 'Hình thức không hợp lệ' }, required: [true, 'Vui lòng chọn hình thức'] },
    location: { type: String, trim: true, required: [isOffline, 'Vui lòng nhập địa điểm'] },
    // BR-16, BR-49: ai được thấy link / mật khẩu do toEventJSON quyết định, không lộ ra ở đây
    online: {
      platform: { type: String, enum: { values: PLATFORMS, message: 'Nền tảng không hợp lệ' }, required: [isOnline, 'Vui lòng chọn nền tảng'] },
      link: {
        type: String, trim: true, required: [isOnline, 'Vui lòng nhập link cuộc họp'],
        validate: { validator: (v) => !v || /^https?:\/\/\S+$/.test(v), message: 'Link cuộc họp không hợp lệ' },
      },
      meetingId: { type: String, trim: true },
      password: { type: String, trim: true },
      guide: { type: String, trim: true },
    },
    capacity: {
      type: Number,
      required: [true, 'Vui lòng nhập số chỗ tối đa'],
      min: [1, 'Số chỗ tối đa phải từ 1 trở lên'],
      validate: { validator: Number.isInteger, message: 'Số chỗ tối đa phải là số nguyên' },
    },
    coverImage: { type: String, default: null }, // đường dẫn file trong /uploads
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // BR-52: ban tổ chức (không gồm người tạo); chỉ người tạo thêm/bớt, qua organizerController
    organizers: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [] },
  },
  { timestamps: true }
);

eventSchema.index({ startTime: 1 });
eventSchema.index({ regCloseAt: 1 }); // trang "Đang mở đăng ký" xếp theo Đóng ĐK (BR-39)

module.exports = mongoose.model('Event', eventSchema);
