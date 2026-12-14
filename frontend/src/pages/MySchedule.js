// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// "Lịch của tôi": sự kiện bạn tổ chức + sự kiện bạn đã đăng ký (BR-39), cùng 2 chế độ như trang Sự kiện.
import { mineEvents } from '../mocks/api';
import { SchedulePage } from './Events';

// TODO(TV3): api.get('/events/mine').then((r) => r.data)
const loadMine = () => mineEvents();

export default function MySchedule() {
  return <SchedulePage title="Lịch của tôi" sub="Sự kiện bạn tổ chức và sự kiện bạn đã đăng ký." load={loadMine} />;
}
