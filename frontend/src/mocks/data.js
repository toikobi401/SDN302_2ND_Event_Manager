// Dữ liệu giả cho giao diện mockup, chép từ backend/db/*.json (mốc "bây giờ" = 14/12/2026 10:00).
// TODO(cả nhóm): xoá thư mục src/mocks khi mọi trang đã gọi API thật qua src/api.js.
export const NOW_ISO = '2026-12-14T10:00:00+07:00';

export const CATEGORIES = [
  { name: 'Hội thảo', color: '#3E4C7A', tint: '#E6E8EF' },
  { name: 'Workshop', color: '#74405C', tint: '#EEE5EA' },
  { name: 'Thể thao', color: '#5E6B33', tint: '#E8EADF' },
  { name: 'Nghệ thuật', color: '#96650F', tint: '#F2EAD9' },
  { name: 'Tình nguyện', color: '#8A5A3B', tint: '#EFE6DE' },
  { name: 'Khác', color: '#5C6470', tint: '#E9E8E4' },
];
export const PLATFORMS = ['Zoom', 'Google Meet', 'Microsoft Teams', 'Khác'];

const t = (s) => s + '+07:00';
// password chỉ có trong mock để đăng nhập thử; backend không bao giờ trả password.
export const users = [
  { _id: 'u1', name: 'Admin', email: 'admin@example.com', password: 'admin123', role: 'admin', lockedAt: null, createdAt: t('2026-10-01T08:00') },
  { _id: 'u2', name: 'Nguyễn Văn An', email: 'an@example.com', password: '123456', role: 'user', lockedAt: null, createdAt: t('2026-10-01T08:00') },
  { _id: 'u3', name: 'Trần Thị Bình', email: 'binh@example.com', password: '123456', role: 'user', lockedAt: null, createdAt: t('2026-10-01T08:00') },
  { _id: 'u4', name: 'Lê Minh Chi', email: 'chi@example.com', password: '123456', role: 'user', lockedAt: null, createdAt: t('2026-10-01T08:00') },
  { _id: 'u5', name: 'Phạm Quốc Dũng', email: 'dung@example.com', password: '123456', role: 'user', lockedAt: t('2026-11-09T10:00'), createdAt: t('2026-10-01T08:00') },
  { _id: 'u6', name: 'Hoàng Thu Hà', email: 'ha@example.com', password: '123456', role: 'user', lockedAt: t('2026-12-09T10:00'), createdAt: t('2026-10-01T08:00') },
];

const ev = (o) => ({ description: '', coverImage: null, mode: 'offline', ...o });
export const events = [
  ev({ _id: 'e1', title: 'Họp CLB Lập trình', description: 'Họp định kỳ tháng 12, phân công dự án cuối kỳ.', category: 'Khác', location: 'Phòng 305', capacity: 30, createdBy: 'u2',
       startTime: t('2026-12-10T19:00'), endTime: t('2026-12-10T21:00'), regOpenAt: t('2026-12-01T08:00'), regCloseAt: t('2026-12-10T18:00') }),
  ev({ _id: 'e2', title: 'Hội thảo AI trong giáo dục', description: 'Chia sẻ ứng dụng AI vào việc học và giảng dạy.', category: 'Hội thảo', location: 'Hội trường A', capacity: 100, createdBy: 'u2',
       startTime: t('2026-12-16T09:00'), endTime: t('2026-12-16T11:00'), regOpenAt: t('2026-12-01T08:00'), regCloseAt: t('2026-12-15T23:59') }),
  ev({ _id: 'e3', title: 'Workshop ReactJS cơ bản', description: 'Thực hành dựng giao diện với React và React-Bootstrap. Mang laptop.', category: 'Workshop', location: 'Phòng Lab 2', capacity: 2, createdBy: 'u2',
       startTime: t('2026-12-18T14:00'), endTime: t('2026-12-18T16:30'), regOpenAt: t('2026-11-01T08:00'), regCloseAt: t('2026-12-18T12:00') }),
  ev({ _id: 'e4', title: 'Giải chạy bộ gây quỹ', description: 'Chạy 5km gây quỹ học bổng cho sinh viên khó khăn.', category: 'Thể thao', location: 'Công viên Thống Nhất', capacity: 200, createdBy: 'u3',
       startTime: t('2026-12-20T06:00'), endTime: t('2026-12-20T09:00'), regOpenAt: t('2026-12-01T08:00'), regCloseAt: t('2026-12-13T23:59') }),
  ev({ _id: 'e5', title: 'Chia sẻ kinh nghiệm thực tập', description: 'Anh chị khoá trước chia sẻ về phỏng vấn và thực tập.', category: 'Hội thảo', mode: 'online', capacity: 50, createdBy: 'u5',
       online: { platform: 'Zoom', link: 'https://zoom.us/j/84522319907', meetingId: '845 2231 9907', password: 'TT2612', guide: 'Vào trước 5 phút, đổi tên hiển thị thành họ tên thật.' },
       startTime: t('2026-12-22T18:00'), endTime: t('2026-12-22T20:00'), regOpenAt: t('2026-12-05T08:00'), regCloseAt: t('2026-12-22T12:00') }),
  ev({ _id: 'e6', title: 'Ngày hội việc làm IT 2026', description: 'Gặp gỡ doanh nghiệp, nộp CV trực tiếp.', category: 'Khác', location: 'Sảnh chính', capacity: 300, createdBy: 'u1',
       startTime: t('2026-12-28T08:00'), endTime: t('2026-12-28T17:00'), regOpenAt: t('2026-12-01T08:00'), regCloseAt: t('2026-12-27T23:59') }),
  ev({ _id: 'e7', title: 'Tổng kết học kỳ', description: 'Tổng kết hoạt động và khen thưởng.', category: 'Khác', location: 'Hội trường B', capacity: 150, createdBy: 'u1',
       startTime: t('2027-01-05T14:00'), endTime: t('2027-01-05T16:00'), regOpenAt: t('2026-12-20T08:00'), regCloseAt: t('2027-01-04T23:59') }),
];

const reg = (_id, event, user, phone, createdAt, note = '') => ({ _id, event, user, phone, note, createdAt: t(createdAt) });
export const registrations = [
  reg('r1', 'e1', 'u3', '0934567890', '2026-12-02T10:00'),
  reg('r2', 'e2', 'u3', '0934567890', '2026-12-03T09:00'), reg('r3', 'e2', 'u4', '0901234567', '2026-12-01T08:30'),
  reg('r4', 'e3', 'u4', '0901234567', '2026-12-02T20:15', 'Mang laptop riêng'), reg('r5', 'e3', 'u5', '0912345678', '2026-11-05T09:40'),
  reg('r6', 'e4', 'u2', '0987654321', '2026-12-02T07:30'), reg('r7', 'e4', 'u4', '0901234567', '2026-12-03T19:02'),
  reg('r8', 'e5', 'u4', '0901234567', '2026-12-05T10:11'),
  reg('r9', 'e6', 'u2', '0987654321', '2026-12-05T12:00'), reg('r10', 'e6', 'u3', '0934567890', '2026-12-04T16:20'), reg('r11', 'e6', 'u4', '0901234567', '2026-12-06T14:47', 'Mang 5 bản CV'),
];
