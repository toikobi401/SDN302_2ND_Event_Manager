// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Đăng ký tham gia & lịch của TV3 (BR-31…38, BR-49) qua API thật.
const test = require('node:test');
const assert = require('node:assert');
const { setup, api } = require('./helpers');
const Event = require('../models/Event');
const User = require('../models/User');
const Registration = require('../models/Registration');

setup();
test.before(() => Registration.init()); // index unique (event, user)

const H = 3600e3;
const at = (h) => new Date(Date.now() + h * H);
let n = 0;
async function signup(role = 'user') {
  n += 1;
  const r = await api('POST', '/auth/register', { body: { name: `Người ${n}`, email: `u${n}@x.com`, password: '123456' } });
  if (role === 'admin') await User.updateOne({ _id: r.body.user._id }, { role: 'admin' });
  return { token: r.body.token, id: r.body.user._id };
}
const makeEvent = (owner, o = {}) => Event.create({
  title: 'Sự kiện', category: 'Khác', mode: 'offline', location: 'P1', capacity: 10, createdBy: owner.id,
  regOpenAt: at(-24), regCloseAt: at(24), startTime: at(48), endTime: at(50), ...o,
});
const reg = (e, u, body = { phone: '0901 234 567' }) => api('POST', `/events/${e._id}/register`, { token: u.token, body });

test('đăng ký thành công: 201, SĐT chuẩn hoá; /events/mine có sự kiện với isRegistered', async () => {
  const owner = await signup(), u = await signup();
  const e = await makeEvent(owner);
  const r = await reg(e, u, { phone: '0901.234.567', note: '  Ăn chay ' });
  assert.equal(r.status, 201);
  assert.equal(r.body.phone, '0901234567');
  assert.equal(r.body.note, 'Ăn chay');
  const mine = await api('GET', '/events/mine', { token: u.token });
  assert.equal(mine.body.length, 1);
  assert.equal(mine.body[0].isRegistered, true);
  assert.equal(mine.body[0].registeredCount, 1);
  assert.equal(mine.body[0].status, 'open');
});

test('chặn: sự kiện của mình 400, admin 403, đăng ký lần 2 409, SĐT sai 400, chưa đăng nhập 401, id sai 404', async () => {
  const owner = await signup(), u = await signup(), admin = await signup('admin');
  const e = await makeEvent(owner);
  assert.equal((await reg(e, owner)).status, 400);
  assert.equal((await reg(e, admin)).status, 403);
  assert.equal((await reg(e, u)).status, 201);
  assert.deepEqual(await reg(e, u), { status: 409, body: { message: 'Bạn đã đăng ký sự kiện này' } });
  const u2 = await signup();
  assert.deepEqual(await reg(e, u2, { phone: '123' }), { status: 400, body: { message: 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0' } });
  assert.equal((await api('POST', `/events/${e._id}/register`, { body: { phone: '0901234567' } })).status, 401);
  assert.equal((await reg({ _id: 'abc' }, u2)).status, 404);
});

test('chỉ đăng ký khi đang mở: chưa mở / đã đóng / hết chỗ / đã bắt đầu → 400 (BR-31)', async () => {
  const owner = await signup(), u = await signup(), u2 = await signup();
  const cases = [
    [{ regOpenAt: at(1) }, 'Sự kiện chưa mở đăng ký'],
    [{ regCloseAt: at(-1) }, 'Sự kiện đã đóng đăng ký'],
    [{ regOpenAt: at(-5), regCloseAt: at(-3), startTime: at(-2), endTime: at(2) }, 'Sự kiện đã bắt đầu'],
  ];
  for (const [o, message] of cases) assert.deepEqual(await reg(await makeEvent(owner, o), u), { status: 400, body: { message } });
  const full = await makeEvent(owner, { capacity: 1 });
  assert.equal((await reg(full, u)).status, 201);
  assert.deepEqual(await reg(full, u2), { status: 400, body: { message: 'Sự kiện đã hết chỗ' } });
});

test('BR-36: nhiều người đăng ký cùng lúc vào chỗ cuối cùng → chỉ đúng số chỗ thành công', async () => {
  const owner = await signup();
  const users = []; for (let i = 0; i < 6; i++) users.push(await signup());
  const e = await makeEvent(owner, { capacity: 2 });
  const results = await Promise.all(users.map((u) => reg(e, u)));
  assert.equal(results.filter((r) => r.status === 201).length, 2);
  assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 400 && r.body.message === 'Sự kiện đã hết chỗ'));
  assert.equal(await Registration.countDocuments({ event: e._id }), 2);
  assert.deepEqual((await Registration.find({ event: e._id }).distinct('seat')).sort(), [1, 2]);
});

test('BR-36: huỷ thì trả ghế, người sau lấy lại đúng ghế đó; ghế đã có người thì DB chặn', async () => {
  const owner = await signup(), a = await signup(), b = await signup(), c = await signup(), d = await signup();
  const e = await makeEvent(owner, { capacity: 2 });
  await reg(e, a); await reg(e, b);
  await api('DELETE', `/events/${e._id}/register`, { token: a.token });
  assert.equal((await reg(e, c)).status, 201);
  assert.equal((await Registration.findOne({ event: e._id, user: c.id })).seat, 1);
  assert.equal((await reg(e, d)).body.message, 'Sự kiện đã hết chỗ');
  await assert.rejects(Registration.create({ event: e._id, user: d.id, seat: 2, phone: '0901234567' }), { code: 11000 });
});

test('BR-34: sửa thông tin khi đăng ký còn mở; đóng (hết hạn hoặc đóng sớm) thì 400; gia hạn mở lại thì sửa được', async () => {
  const owner = await signup(), u = await signup();
  const e = await makeEvent(owner);
  await reg(e, u);
  const put = (body) => api('PUT', `/events/${e._id}/register`, { token: u.token, body });
  const ok = await put({ phone: '0987654321', note: 'Đến muộn' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.note, 'Đến muộn');
  await Event.updateOne({ _id: e._id }, { regCloseAt: at(-0.01) }); // đóng sớm (BR-23)
  assert.deepEqual(await put({ phone: '0987654321' }), { status: 400, body: { message: 'Đăng ký đã đóng, không sửa được thông tin' } });
  await Event.updateOne({ _id: e._id }, { regCloseAt: at(24) }); // gia hạn = mở lại (BR-24)
  assert.equal((await put({ phone: '0987654321' })).status, 200);
  const stranger = await signup();
  assert.equal((await api('PUT', `/events/${e._id}/register`, { token: stranger.token, body: { phone: '0987654321' } })).status, 404);
});

test('BR-35: huỷ trước giờ bắt đầu thì trả lại chỗ; sau giờ bắt đầu thì 400', async () => {
  const owner = await signup(), a = await signup(), b = await signup();
  const e = await makeEvent(owner, { capacity: 1 });
  await reg(e, a);
  assert.equal((await reg(e, b)).status, 400);
  assert.equal((await api('DELETE', `/events/${e._id}/register`, { token: a.token })).status, 200);
  assert.equal((await reg(e, b)).status, 201); // chỗ đã được trả lại
  const started = await makeEvent(owner, { regOpenAt: at(-5), regCloseAt: at(-3), startTime: at(-2), endTime: at(2) });
  await Registration.create({ event: started._id, user: b.id, phone: '0901234567' });
  assert.deepEqual(await api('DELETE', `/events/${started._id}/register`, { token: b.token }), { status: 400, body: { message: 'Sự kiện đã bắt đầu, không huỷ được' } });
});

test('/events/mine: sự kiện mình tạo + đã đăng ký, không có sự kiện khác, xếp theo giờ bắt đầu', async () => {
  const me = await signup(), other = await signup();
  const late = await makeEvent(me, { title: 'Mình tạo', startTime: at(72), endTime: at(73) });
  const early = await makeEvent(other, { title: 'Đã đăng ký' });
  await makeEvent(other, { title: 'Không liên quan' });
  await reg(early, me);
  const r = await api('GET', '/events/mine', { token: me.token });
  assert.deepEqual(r.body.map((e) => e.title), ['Đã đăng ký', 'Mình tạo']);
  assert.equal(r.body[1].createdBy.name, 'Người ' + (n - 1));
  assert.equal(String(late._id), r.body[1]._id);
});

test('/registrations/mine: tab Sắp tới / Đã qua theo giờ kết thúc; online chỉ lộ link khi đang diễn ra (BR-49)', async () => {
  const owner = await signup(), u = await signup();
  const online = { platform: 'Zoom', link: 'https://zoom.us/j/1', meetingId: '1', password: 'pw', guide: 'Vào sớm' };
  const soon = await makeEvent(owner, { title: 'Sắp tới', mode: 'online', online, location: undefined });
  const live = await makeEvent(owner, { title: 'Đang diễn ra', mode: 'online', online, location: undefined, regOpenAt: at(-5), regCloseAt: at(-3), startTime: at(-1), endTime: at(1) });
  const past = await makeEvent(owner, { title: 'Đã qua', regOpenAt: at(-9), regCloseAt: at(-8), startTime: at(-6), endTime: at(-5) });
  await reg(soon, u, { phone: '0901234567', note: 'Ghi chú' });
  for (const e of [live, past]) await Registration.create({ event: e._id, user: u.id, phone: '0901234567' });
  const up = await api('GET', '/registrations/mine?tab=upcoming', { token: u.token });
  assert.deepEqual(up.body.map((x) => x.event.title), ['Đang diễn ra', 'Sắp tới']);
  assert.deepEqual(up.body[1].event.online, { platform: 'Zoom', guide: 'Vào sớm' });
  assert.equal(up.body[0].event.online.password, 'pw');
  assert.equal(up.body[1].registration.note, 'Ghi chú');
  const old = await api('GET', '/registrations/mine?tab=past', { token: u.token });
  assert.deepEqual(old.body.map((x) => x.event.title), ['Đã qua']);
  assert.equal((await api('GET', '/registrations/mine?tab=abc', { token: u.token })).status, 400);
});

test('người tham gia: tài khoản đã xoá vẫn giữ ghế và vẫn hiện, số người khớp danh sách', async () => {
  const owner = await signup(), u = await signup(), gone = await signup();
  const e = await makeEvent(owner);
  await reg(e, u); await reg(e, gone);
  await User.deleteOne({ _id: gone.id });
  const r = await api('GET', `/events/${e._id}/participants`, { token: owner.token });
  assert.equal(r.body.event.registeredCount, 2);
  assert.deepEqual(r.body.participants.map((p) => [p.name, p.email]), [['Người ' + (n - 1), `u${n - 1}@x.com`], ['Tài khoản đã xoá', null]]);
});

test('BR-37: người tạo và admin xem người tham gia kèm SĐT, ghi chú theo thứ tự đăng ký; người khác 403', async () => {
  const owner = await signup(), a = await signup(), b = await signup(), admin = await signup('admin'), stranger = await signup();
  const e = await makeEvent(owner);
  await reg(e, b, { phone: '0912345678' });
  await reg(e, a, { phone: '0901234567', note: 'Mang laptop' });
  const r = await api('GET', `/events/${e._id}/participants`, { token: owner.token });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.participants.map((p) => [p.phone, p.note]), [['0912345678', ''], ['0901234567', 'Mang laptop']]);
  assert.equal(r.body.event.registeredCount, 2);
  assert.ok(r.body.participants[0].email && r.body.participants[0].registeredAt);
  assert.equal((await api('GET', `/events/${e._id}/participants`, { token: admin.token })).status, 200);
  assert.deepEqual(await api('GET', `/events/${e._id}/participants`, { token: stranger.token }), { status: 403, body: { message: 'Không có quyền' } });
});
