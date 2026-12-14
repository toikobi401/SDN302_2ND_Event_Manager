const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Vui lòng nhập tiêu đề'], trim: true },
    description: { type: String, default: '' },
    location: { type: String, default: '' },
    startTime: { type: Date, required: [true, 'Vui lòng nhập thời gian bắt đầu'] },
    endTime: {
      type: Date,
      required: [true, 'Vui lòng nhập thời gian kết thúc'],
      validate: {
        validator(value) {
          return !this.startTime || value > this.startTime;
        },
        message: 'Thời gian kết thúc phải sau thời gian bắt đầu',
      },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

eventSchema.index({ startTime: 1 });

module.exports = mongoose.model('Event', eventSchema);
