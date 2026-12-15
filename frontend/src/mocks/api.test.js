// API giả phải áp dụng đúng quy tắc nghiệp vụ, để mockup phản ánh đúng hành vi của backend.
import * as api from './api';

const as = (id) => (id ? localStorage.setItem('mockUserId', id) : localStorage.removeItem('mockUserId'));
const msg = (p) => p.then(() => 'OK', (e) => e.response.data.message);

test('trạng thái 7 sự kiện mẫu lúc 14/12 10:00 (BR-27)', async () => {
  as('u2');
  const list = await api.listEvents();
  expect(list.map((e) => e.status)).toEqual(['ended', 'open', 'full', 'closed', 'open', 'open', 'not_open']);
});

test('BR-49: người đã đăng ký chưa thấy link khi sự kiện chưa bắt đầu; người tạo thấy đủ; khách chỉ thấy nền tảng', async () => {
  as('u4');
  const reg = await api.getEvent('e5');
  expect(reg.online).toEqual({ platform: 'Zoom', guide: expect.any(String) });
  as('u5');
  expect((await api.getEvent('e5')).online.password).toBe('TT2612');
  as(null);
  expect((await api.getEvent('e5')).online).toEqual({ platform: 'Zoom' });
});

test('đăng ký: chặn sự kiện của mình, hết chỗ, đã đóng, admin; SĐT chuẩn hoá', async () => {
  as('u2');
  expect(await msg(api.register('e2', { phone: '0987654321' }))).toBe('Không thể đăng ký sự kiện của chính mình');
  as('u3');
  expect(await msg(api.register('e3', { phone: '0934567890' }))).toBe('Sự kiện đã hết chỗ');
  expect(await msg(api.register('e5', { phone: '123' }))).toBe('Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0');
  expect((await api.register('e5', { phone: '0934 567 890' })).phone).toBe('0934567890');
  as('u1');
  expect(await msg(api.register('e2', { phone: '0900000000' }))).toBe('Admin không đăng ký tham gia');
  as('u4');
  expect(await msg(api.updateRegistration('e4', { phone: '0901234567' }))).toBe('Đăng ký đã đóng, không sửa được thông tin');
});

test('sửa sự kiện: chỉ gia hạn Đóng ĐK, không sửa Mở ĐK khi đã mở', async () => {
  as('u3');
  const e = await api.getEvent('e4');
  expect(await msg(api.updateEvent('e4', { ...e, regCloseAt: '2026-12-12T10:00:00+07:00' }))).toMatch(/Chỉ được gia hạn/);
  expect(await msg(api.updateEvent('e4', { ...e, regOpenAt: '2026-12-02T08:00:00+07:00' }))).toMatch(/không sửa được thời điểm mở/);
  const reopened = await api.updateEvent('e4', { ...e, regCloseAt: '2026-12-19T23:59:00+07:00' });
  expect(reopened.status).toBe('open'); // BR-24: gia hạn = mở lại
});

test('xoá tài khoản: chỉ khi khoá đủ 30 ngày, dọn sự kiện và lượt đăng ký (BR-43, BR-44)', async () => {
  as('u1');
  expect(await msg(api.deleteUser('u6'))).toBe('Chỉ xoá được tài khoản đã khoá từ 30 ngày');
  await api.deleteUser('u5');
  expect((await api.listEvents()).some((e) => e._id === 'e5')).toBe(false);
  expect((await api.getParticipants('e3')).participants.map((p) => p.name)).toEqual(['Lê Minh Chi']);
});

test('isMockId: id giả thì true, ObjectId thật thì false', () => {
  expect(api.isMockId('e3')).toBe(true);
  expect(api.isMockId('665b00000000000000000003')).toBe(false);
});
