// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Ban tổ chức (BR-52), vé QR (BR-53), soát vé (BR-54), không huỷ sau khi đã vào (BR-55), BR-37 mở rộng.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { setup, api } = require('./helpers');
const Event = require('../models/Event');
const User = require('../models/User');
const Registration = require('../models/Registration');
const { QR_DIR, normalizeCode } = require('../utils/tickets');

setup();
test.before(() => Promise.all([Registration.init(), Event.init()]));
const made = [];
test.after(() => { for (const id of made) fs.rmSync(path.join(QR_DIR, String(id)), { recursive: true, force: true }); });

const H = 3600e3;
const at = (h) => new Date(Date.now() + h * H);
let n = 0;
async function signup(role = 'user') {
  n += 1;
  const r = await api('POST', '/auth/register', { body: { name: `Người ${n}`, email: `t${n}@x.com`, password: '123456' } });
  if (role === 'admin') await User.updateOne({ _id: r.body.user._id }, { role: 'admin' });
  return { token: r.body.token, id: r.body.user._id, email: `t${n}@x.com` };
}
async function makeEvent(owner, o = {}) {
  const e = await Event.create({ title: 'Sự kiện', category: 'Khác', mode: 'offline', location: 'P1', capacity: 10, createdBy: owner.id,
    regOpenAt: at(-24), regCloseAt: at(0.25), startTime: at(0.5), endTime: at(3), ...o });
  made.push(e._id);
  return e;
}
const register = (e, u) => api('POST', `/events/${e._id}/register`, { token: u.token, body: { phone: '0901234567' } });
// BR-53: API chỉ trả mã vé từ giờ bắt đầu; test soát vé đọc mã thẳng từ DB như người tham gia mở vé lúc tới cửa
const codeOf = async (e, u) => { const r = await Registration.findOne({ event: e._id, user: u.id }); return `${r.ticketCode.slice(0, 4)}-${r.ticketCode.slice(4)}`; };
const addOrg = (e, owner, email) => api('POST', `/events/${e._id}/organizers`, { token: owner.token, body: { email } });
const checkin = (e, u, code) => api('POST', `/events/${e._id}/checkin`, { token: u.token, body: { code } });

test('chuẩn hoá mã vé: bỏ gạch, khoảng trắng, không phân biệt hoa thường', () => {
  assert.equal(normalizeCode(' k7q4-mx9p '), 'K7Q4MX9P');
  assert.equal(normalizeCode('K7Q4 MX9P'), 'K7Q4MX9P');
});

test('BR-53: vé sự kiện trực tiếp có mã 8 ký tự và ảnh QR trong qrs/<event-id>, nhưng chỉ trả ra từ 1 tiếng trước giờ bắt đầu; online không có vé', async () => {
  const owner = await signup(), u = await signup();
  const e = await makeEvent(owner, { regCloseAt: at(4), startTime: at(5), endTime: at(7) });
  const r = await register(e, u);
  assert.equal(r.status, 201);
  assert.deepEqual([r.body.hasTicket, r.body.ticketCode, r.body.qrPath], [true, null, null]); // còn hơn 1 tiếng: không lộ mã
  assert.equal(new Date(r.body.ticketOpensAt).getTime(), new Date(e.startTime).getTime() - 3600e3);
  const reg = await Registration.findOne({ event: e._id, user: u.id });
  assert.match(reg.ticketCode, /^[2-9A-HJKMNP-Z]{8}$/);
  // Tên file ảnh QR ngẫu nhiên 128 bit, không chứa mã vé (không dò mã qua /qrs)
  assert.match(reg.qrPath, new RegExp(`^/qrs/${e._id}/[A-Za-z0-9_-]{22}\\.png$`));
  assert.equal(reg.qrPath.includes(reg.ticketCode), false);
  assert.ok(fs.existsSync(path.join(QR_DIR, String(e._id), path.basename(reg.qrPath))));
  // Còn 30 phút tới giờ bắt đầu (đã vào khung 1 tiếng): /registrations/mine trả mã và ảnh
  await Event.updateOne({ _id: e._id }, { regCloseAt: at(0.25), startTime: at(0.5) });
  const mine = await api('GET', '/registrations/mine', { token: u.token });
  assert.equal(mine.body[0].registration.ticketCode, `${reg.ticketCode.slice(0, 4)}-${reg.ticketCode.slice(4)}`);
  assert.equal(mine.body[0].registration.qrPath, reg.qrPath);
  const online = await makeEvent(owner, { mode: 'online', location: undefined, online: { platform: 'Zoom', link: 'https://zoom.us/j/1' } });
  const r2 = await register(online, u);
  assert.deepEqual([r2.body.hasTicket, r2.body.ticketCode, r2.body.qrPath], [false, null, null]);
  // Người tổ chức không thấy mã vé trong danh sách người tham gia
  const list = await api('GET', `/events/${e._id}/participants`, { token: owner.token });
  assert.equal(JSON.stringify(list.body).includes(reg.ticketCode), false);
});

test('BR-53: /registrations/mine cấp lại mã và ảnh QR cho lượt đăng ký cũ thiếu vé; huỷ đăng ký thì xoá ảnh', async () => {
  const owner = await signup(), u = await signup();
  const e = await makeEvent(owner, { regCloseAt: at(10), startTime: at(20), endTime: at(22) });
  await Registration.create({ event: e._id, user: u.id, seat: 1, phone: '0901234567' }); // như dữ liệu cũ
  const mine = await api('GET', '/registrations/mine', { token: u.token });
  assert.equal(mine.body[0].registration.hasTicket, true);
  assert.equal(mine.body[0].registration.ticketCode, null); // còn hơn 1 tiếng tới giờ bắt đầu
  const { ticketCode, qrPath } = await Registration.findOne({ event: e._id, user: u.id });
  assert.match(ticketCode, /^.{8}$/);
  const file = path.join(QR_DIR, String(e._id), path.basename(qrPath));
  assert.ok(fs.existsSync(file));
  assert.ok(qrPath.endsWith('.png'));
  assert.equal((await api('DELETE', `/events/${e._id}/register`, { token: u.token })).status, 200);
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(fs.existsSync(file), false);
});

test('BR-52: chỉ người tạo thêm/bớt ban tổ chức; admin và thành viên không được; các điều kiện thêm', async () => {
  const owner = await signup(), member = await signup(), other = await signup(), admin = await signup('admin'), locked = await signup(), registered = await signup();
  await User.updateOne({ _id: locked.id }, { lockedAt: new Date() });
  const e = await makeEvent(owner, { regCloseAt: at(10), startTime: at(20), endTime: at(22) });
  await register(e, registered);
  const r = await addOrg(e, owner, member.email.toUpperCase());
  assert.equal(r.status, 201);
  assert.deepEqual(r.body.map((x) => x.email), [member.email]);
  assert.equal((await addOrg(e, admin, other.email)).status, 403);
  assert.equal((await addOrg(e, member, other.email)).status, 403);
  const cases = [['khong-co@x.com', 404], [owner.email, 400], [admin.email, 400], [locked.email, 400], [member.email, 409], [registered.email, 400]];
  for (const [email, status] of cases) assert.equal((await addOrg(e, owner, email)).status, status, email);
  // Thành viên xem được danh sách ban tổ chức, người ngoài thì không
  assert.equal((await api('GET', `/events/${e._id}/organizers`, { token: member.token })).status, 200);
  assert.equal((await api('GET', `/events/${e._id}/organizers`, { token: other.token })).status, 403);
  // Thành viên không đăng ký tham gia được; sự kiện hiện trong Lịch của tôi với isOrganizer
  assert.equal((await register(e, member)).body.message, 'Thành viên ban tổ chức không đăng ký tham gia sự kiện này');
  const mine = await api('GET', '/events/mine', { token: member.token });
  assert.deepEqual(mine.body.map((x) => [String(x._id), x.isOrganizer]), [[String(e._id), true]]);
  // BR-37 mở rộng: thành viên xem SĐT, ghi chú
  const p = await api('GET', `/events/${e._id}/participants`, { token: member.token });
  assert.equal(p.status, 200);
  assert.equal(p.body.participants[0].phone, '0901234567');
  // Bớt thành viên
  assert.equal((await api('DELETE', `/events/${e._id}/organizers/${member.id}`, { token: admin.token })).status, 403);
  const del = await api('DELETE', `/events/${e._id}/organizers/${member.id}`, { token: owner.token });
  assert.deepEqual(del.body, []);
  assert.equal((await api('GET', `/events/${e._id}/participants`, { token: member.token })).status, 403);
});

test('BR-54: người tạo và ban tổ chức soát vé; admin và người khác không; vé dùng một lần; vé sự kiện khác không hợp lệ', async () => {
  const owner = await signup(), member = await signup(), u = await signup(), u2 = await signup(), admin = await signup('admin'), other = await signup();
  const e = await makeEvent(owner);
  const e2 = await makeEvent(owner);
  await addOrg(e, owner, member.email);
  await register(e, u); const code = await codeOf(e, u);
  await register(e2, u2); const code2 = await codeOf(e2, u2);
  assert.equal((await checkin(e, admin, code)).body.message, 'Admin không soát vé');
  assert.equal((await checkin(e, other, code)).status, 403);
  // Xem trước không ghi gì
  const pre = await api('GET', `/events/${e._id}/checkin/${code.toLowerCase()}`, { token: member.token });
  assert.equal(pre.body.ticket.name, `Người ${n - 3}`);
  assert.equal(pre.body.ticket.checkedInAt, null);
  assert.equal(pre.body.ticket.phone, '0901234567'); // trang kết quả quét QR hiện SĐT
  assert.deepEqual([pre.body.registered, pre.body.checkedIn], [1, 0]);
  // Vé của sự kiện khác
  assert.deepEqual(await checkin(e, member, code2), { status: 404, body: { message: 'Vé không hợp lệ cho sự kiện này' } });
  // Thành công rồi dùng lại
  const ok = await checkin(e, member, code.replace('-', ' '));
  assert.equal(ok.status, 200);
  assert.equal(ok.body.ticket.checkedInBy.name, `Người ${n - 4}`);
  assert.equal(ok.body.checkedIn, 1);
  const again = await checkin(e, owner, code);
  assert.equal(again.status, 409);
  assert.match(again.body.message, /^Vé đã dùng lúc .+, người soát: Người/);
  // Danh sách người tham gia có giờ vào cửa
  const p = await api('GET', `/events/${e._id}/participants`, { token: owner.token });
  assert.ok(p.body.participants[0].checkedInAt);
  assert.equal(p.body.checkedInCount, 1);
  // BR-55: đã vào cửa thì không huỷ được (sự kiện chưa bắt đầu)
  assert.equal((await api('DELETE', `/events/${e._id}/register`, { token: u.token })).body.message, 'Bạn đã vào cửa, không huỷ đăng ký được nữa');
});

test('BR-54: hai người soát cùng một vé cùng lúc → chỉ một bên thành công', async () => {
  const owner = await signup(), member = await signup(), u = await signup();
  const e = await makeEvent(owner);
  await addOrg(e, owner, member.email);
  await register(e, u); const code = await codeOf(e, u);
  const rs = await Promise.all([checkin(e, owner, code), checkin(e, member, code), checkin(e, owner, code)]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409, 409]);
});

test('BR-54: ngoài khung giờ soát vé (trước 60 phút / sau khi kết thúc) → 400; sự kiện online → 400', async () => {
  const owner = await signup(), u = await signup();
  const early = await makeEvent(owner, { regCloseAt: at(1), startTime: at(2), endTime: at(4) });
  const code = (await register(early, u)).body.ticketCode;
  assert.match((await checkin(early, owner, code)).body.message, /^Chưa tới giờ soát vé \(mở lúc /);
  const ended = await makeEvent(owner, { regOpenAt: at(-10), regCloseAt: at(-9), startTime: at(-8), endTime: at(-1) });
  await Registration.create({ event: ended._id, user: u.id, seat: 1, phone: '0901234567', ticketCode: 'ABCD2345' });
  assert.equal((await checkin(ended, owner, 'ABCD-2345')).body.message, 'Sự kiện đã kết thúc');
  const online = await makeEvent(owner, { mode: 'online', location: undefined, online: { platform: 'Zoom', link: 'https://zoom.us/j/1' } });
  assert.equal((await checkin(online, owner, 'ABCD-2345')).body.message, 'Sự kiện online không có vé vào cửa');
});

test('xoá sự kiện thì xoá thư mục qrs/<event-id>', async () => {
  const owner = await signup(), u = await signup();
  const e = await makeEvent(owner);
  await register(e, u);
  assert.ok(fs.existsSync(path.join(QR_DIR, String(e._id))));
  await api('DELETE', `/events/${e._id}`, { token: owner.token });
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(fs.existsSync(path.join(QR_DIR, String(e._id))), false);
});
