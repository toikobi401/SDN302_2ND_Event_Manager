// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// "Lịch của tôi": sự kiện bạn tổ chức + sự kiện bạn đã đăng ký (BR-39), cùng 2 chế độ như trang Sự kiện.
import api from '../api';
import { SchedulePage } from './Events';

// GET /api/events/mine — sự kiện mình tạo + đã đăng ký (BR-39)
const loadMine = () => api.get('/events/mine').then((r) => r.data);

export default function MySchedule() {
  return <SchedulePage title="Lịch của tôi" sub="Sự kiện bạn tổ chức và sự kiện bạn đã đăng ký." load={loadMine} />;
}
