// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Xếp cột cho sự kiện chồng giờ trên dòng giờ của chế độ Lịch.
import { lanes } from './EventCalendar';

test('Lịch: sự kiện chồng giờ chia cột trong khung giờ đó, sự kiện không trùng ai rộng hết dòng', () => {
  const ev = (id, s, e) => ({ _id: id, startTime: `2026-12-18T${s}:00+07:00`, endTime: `2026-12-18T${e}:00+07:00` });
  const cols = (list) => Object.fromEntries(lanes(list).map(({ e, l, n }) => [e._id, `${l}/${n}`]));
  // 3 sự kiện chiều chồng nhau → 3 cột; 2 sự kiện sáng không trùng ai → mỗi cái 1 cột riêng
  expect(cols([ev('sang', '09:00', '10:00'), ev('ngan', '10:00', '10:15'), ev('W', '14:00', '16:30'), ev('A', '14:30', '15:30'), ev('B', '15:00', '17:00')]))
    .toEqual({ sang: '0/1', ngan: '0/1', W: '0/3', A: '1/3', B: '2/3' });
  // Z bắt đầu khi X kết thúc → dùng lại cột của X, nhóm vẫn 2 cột vì Y còn chạy
  expect(cols([ev('X', '08:00', '09:00'), ev('Y', '08:30', '09:30'), ev('Z', '09:00', '10:00')])).toEqual({ X: '0/2', Y: '1/2', Z: '0/2' });
  // Khối 15 phút được nới cao ~32 phút → sự kiện bắt đầu sau 15 phút phải sang cột bên cạnh, không bị đè
  expect(cols([ev('P', '10:00', '10:15'), ev('Q', '10:15', '11:00')])).toEqual({ P: '0/2', Q: '1/2' });
});
