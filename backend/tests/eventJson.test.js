// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// getEventStatus (BR-27) và toEventJSON (BR-16, BR-49) — hàm của TV2, TV3 viết trước.
const test = require('node:test');
const assert = require('node:assert');
const { getEventStatus } = require('../utils/eventStatus');
const { toEventJSON } = require('../utils/eventJson');

const H = 3600e3, now = new Date('2026-12-14T10:00:00+07:00');
const at = (h) => new Date(now.getTime() + h * H);
const ev = (o = {}) => ({ _id: 'e1', title: 'E', category: 'Khác', mode: 'offline', location: 'P1', capacity: 2, createdBy: { _id: 'owner', name: 'Chủ' },
  regOpenAt: at(-48), regCloseAt: at(24), startTime: at(48), endTime: at(50), ...o });

test('getEventStatus: đủ 6 trạng thái, đúng thứ tự xét', () => {
  assert.equal(getEventStatus(ev({ startTime: at(-3), endTime: at(-1) }), 0, now), 'ended');
  assert.equal(getEventStatus(ev({ startTime: at(-1), endTime: at(1) }), 0, now), 'ongoing');
  assert.equal(getEventStatus(ev({ regOpenAt: at(1) }), 0, now), 'not_open');
  assert.equal(getEventStatus(ev({ regCloseAt: at(-1) }), 5, now), 'closed'); // đã đóng xét trước hết chỗ
  assert.equal(getEventStatus(ev(), 2, now), 'full');
  assert.equal(getEventStatus(ev(), 1, now), 'open');
});

test('toEventJSON: hình dạng chung, không lộ coverImage', () => {
  const j = toEventJSON(ev({ coverImage: '/uploads/a.png' }), { registeredCount: 1, isRegistered: true, now });
  assert.deepEqual(Object.keys(j).sort(), ['_id', 'capacity', 'category', 'coverUrl', 'createdBy', 'description', 'endTime', 'isOrganizer', 'isRegistered', 'location', 'mode', 'regCloseAt', 'regOpenAt', 'registeredCount', 'startTime', 'status', 'title'].sort());
  assert.equal(j.coverUrl, '/uploads/a.png');
  assert.deepEqual(j.createdBy, { _id: 'owner', name: 'Chủ' });
});

test('toEventJSON: lọc thông tin họp online theo BR-16, BR-49', () => {
  const online = { platform: 'Zoom', link: 'https://zoom.us/j/1', meetingId: '1', password: 'pw', guide: 'Vào sớm' };
  const before = ev({ mode: 'online', online }), live = ev({ mode: 'online', online, startTime: at(-1), endTime: at(1) });
  const done = ev({ mode: 'online', online, startTime: at(-3), endTime: at(-1) });
  assert.deepEqual(toEventJSON(before, { now }).online, { platform: 'Zoom' }); // khách / chưa đăng ký
  assert.deepEqual(toEventJSON(before, { isRegistered: true, now }).online, { platform: 'Zoom', guide: 'Vào sớm' });
  assert.equal(toEventJSON(live, { isRegistered: true, now }).online.password, 'pw');
  assert.deepEqual(toEventJSON(done, { isRegistered: true, now }).online, { platform: 'Zoom', guide: 'Vào sớm' });
  assert.equal(toEventJSON(before, { viewer: { _id: 'owner', role: 'user' }, now }).online.link, 'https://zoom.us/j/1'); // người tạo
  assert.equal(toEventJSON(before, { viewer: { _id: 'x', role: 'admin' }, now }).online.password, 'pw'); // admin
});
