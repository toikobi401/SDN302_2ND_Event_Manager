// Chủ sở hữu: TV1 — GET /api/public/events/open (BR-02, BR-16, BR-27, BR-29, BR-39, BR-49).
const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { setup, api } = require('./helpers');

setup();
const HOUR = 60 * 60 * 1000;
const ONLINE = { platform: 'Zoom', link: 'https://zoom.us/j/private', meetingId: 'private-id', password: 'private-password', guide: 'Hướng dẫn riêng' };
let owner;
let accountNumber = 0;

async function createAccount(data = {}) {
  accountNumber += 1;
  return User.create({
    name: 'Người dùng', email: `user${accountNumber}@example.com`, password: await bcrypt.hash('123456', 10), ...data,
  });
}

async function login(user) {
  const response = await api('POST', '/auth/login', { body: { email: user.email, password: '123456' } });
  assert.equal(response.status, 200);
  return response.body.token;
}

async function createEvent(data = {}) {
  const now = Date.now();
  return Event.create({
    title: 'Sự kiện đang mở', description: 'Mô tả', category: 'Workshop', mode: 'offline', location: 'Phòng 101',
    capacity: 10, createdBy: owner._id,
    regOpenAt: new Date(now - 24 * HOUR), regCloseAt: new Date(now + 24 * HOUR),
    startTime: new Date(now + 48 * HOUR), endTime: new Date(now + 50 * HOUR), ...data,
  });
}

async function register(event, user) {
  return Registration.create({ event: event._id, user: user._id, phone: '0912345678', note: 'Ghi chú riêng' });
}

async function list(query = {}, options = {}) {
  const search = new URLSearchParams(query).toString();
  return api('GET', `/public/events/open${search ? `?${search}` : ''}`, options);
}
const ids = (response) => response.body.map((event) => event._id);

test.beforeEach(async () => { owner = await createAccount({ name: 'Người tổ chức' }); });

test('khách nhận 200 và mảng rỗng khi không có sự kiện, không cache response (BR-02, BR-39)', async () => {
  const response = await list({}, { withHeaders: true });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, []);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('chỉ trả open trong đủ 6 trạng thái, đếm đúng đăng ký và xếp regCloseAt tăng dần (BR-27, BR-39)', async () => {
  const now = Date.now();
  const participant = await createAccount();
  const later = await createEvent({ regCloseAt: new Date(now + 10 * HOUR) });
  const sooner = await createEvent({ capacity: 2, regCloseAt: new Date(now + 3 * HOUR) });
  const tie = await createEvent({ regCloseAt: sooner.regCloseAt });
  const full = await createEvent({ capacity: 1 });
  await register(full, participant);
  await register(sooner, participant);
  await createEvent({ regOpenAt: new Date(now + HOUR), regCloseAt: new Date(now + 2 * HOUR) });
  await createEvent({ regCloseAt: new Date(now - HOUR) });
  await createEvent({ regCloseAt: new Date(now - 2 * HOUR), startTime: new Date(now - HOUR), endTime: new Date(now + HOUR) }); // BR-50
  await createEvent({ regCloseAt: new Date(now - 3 * HOUR), startTime: new Date(now - 2 * HOUR), endTime: new Date(now - HOUR) });
  const response = await list();
  assert.equal(response.status, 200);
  assert.deepEqual(ids(response), [sooner, tie, later].map((event) => String(event._id)));
  assert.deepEqual(response.body.map((event) => event.registeredCount), [1, 0, 0]);
  assert.ok(response.body.every((event) => event.status === 'open' && event.isRegistered === false));
});

test('biên thời gian: Mở ĐK <= now < Đóng ĐK, không trả sự kiện đã bắt đầu/kết thúc (BR-27, BR-29)', async (t) => {
  const now = Date.now();
  t.mock.timers.enable({ apis: ['Date'], now });
  const opening = await createEvent({ regOpenAt: new Date(now) });
  const closingSoon = await createEvent({ regCloseAt: new Date(now + 1) });
  await createEvent({ regOpenAt: new Date(now + 1) });
  await createEvent({ regCloseAt: new Date(now) });
  await createEvent({ regCloseAt: new Date(now - 1), startTime: new Date(now) }); // BR-50
  await createEvent({ regCloseAt: new Date(now - 2 * HOUR), startTime: new Date(now - HOUR), endTime: new Date(now) }); // BR-50
  const response = await list();
  assert.equal(response.status, 200);
  assert.deepEqual(ids(response), [closingSoon, opening].map((event) => String(event._id)));
});

test('q tìm chuỗi con trong tên, không phân biệt hoa/thường, trim khoảng trắng (BR-39)', async () => {
  const matched = await createEvent({ title: 'Hội thảo React nâng cao' });
  await createEvent({ title: 'Học Node', description: 'Có nội dung React' });
  await createEvent({ title: 'React đã đóng', regCloseAt: new Date(Date.now() - HOUR) });
  const response = await list({ q: '  rEaCt  ' });
  assert.equal(response.status, 200);
  assert.deepEqual(ids(response), [String(matched._id)]);
});

test('q coi ký tự regex là chữ cần tìm, không cho đổi nghĩa tìm kiếm (BR-39)', async () => {
  const workshop = await createEvent({ title: 'Workshop C++ (A.B) [2026]' });
  const literal = await createEvent({ title: 'Chuỗi .*' });
  for (const [q, expected] of [['C++', [workshop]], ['(A.B)', [workshop]], ['[2026]', [workshop]], ['.*', [literal]], ['\\', []]]) {
    const response = await list({ q });
    assert.equal(response.status, 200);
    assert.deepEqual(ids(response), expected.map((event) => String(event._id)));
  }
});

test('lọc riêng và kết hợp q, category, mode chính xác (BR-39)', async () => {
  const matched = await createEvent({ title: 'React online', mode: 'online', online: ONLINE });
  const otherCategory = await createEvent({ title: 'React khác', category: 'Khác', mode: 'online', online: ONLINE });
  const offline = await createEvent({ title: 'React trực tiếp' });
  assert.deepEqual(ids(await list({ q: 'react', category: 'Workshop', mode: 'online' })), [String(matched._id)]);
  assert.deepEqual(ids(await list({ category: 'Khác' })), [String(otherCategory._id)]);
  assert.deepEqual(ids(await list({ mode: 'offline' })), [String(offline._id)]);
  assert.deepEqual(new Set(ids(await list({ mode: 'online' }))), new Set([String(matched._id), String(otherCategory._id)]));
});

test('bộ lọc rỗng coi như không lọc, giá trị không khớp trả 200 [] (BR-39)', async () => {
  const event = await createEvent();
  assert.deepEqual(ids(await list({ q: '  ', category: '', mode: '' })), [String(event._id)]);
  for (const query of [{ q: 'Không tìm thấy' }, { category: 'Không có danh mục' }, { mode: 'invalid' }]) {
    assert.deepEqual(await list(query), { status: 200, body: [] });
  }
});

test('query lặp tạo mảng bị từ chối 400, không đưa object/mảng vào truy vấn MongoDB', async () => {
  await createEvent();
  for (const field of ['q', 'category', 'mode']) {
    assert.deepEqual(await api('GET', `/public/events/open?${field}=a&${field}=b`), {
      status: 400, body: { message: 'Bộ lọc không hợp lệ' },
    });
  }
});

test('response đúng hình dạng chung, chỉ populate tên người tạo, không lộ dữ liệu nội bộ (BR-06, BR-39)', async () => {
  const event = await createEvent({ coverImage: '/uploads/test-cover.png' });
  const response = await list({}, { withHeaders: true });
  assert.equal(response.status, 200);
  const result = response.body[0];
  assert.deepEqual(Object.keys(result).sort(), [
    '_id', 'title', 'description', 'category', 'startTime', 'endTime', 'regOpenAt', 'regCloseAt',
    'mode', 'location', 'capacity', 'registeredCount', 'coverUrl', 'createdBy', 'status', 'isRegistered', 'isOrganizer', // BR-52
  ].sort());
  assert.deepEqual(result.createdBy, { _id: String(owner._id), name: owner.name });
  assert.equal(result.coverUrl, event.coverImage);
  assert.equal(result.startTime, event.startTime.toISOString());
  assert.equal(result.location, event.location);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('khách chỉ thấy nền tảng online, không thấy hướng dẫn/link/mật khẩu dù có người đăng ký (BR-16, BR-49)', async () => {
  const event = await createEvent({ mode: 'online', online: ONLINE });
  await register(event, await createAccount());
  const response = await list();
  assert.equal(response.status, 200);
  assert.deepEqual(response.body[0].online, { platform: ONLINE.platform });
  assert.equal(response.body[0].registeredCount, 1);
  assert.equal(response.body[0].isRegistered, false);
  assert.equal(response.body[0].location, undefined);
});

test('đăng nhập xác định isRegistered theo đúng user, chỉ hiện guide trước giờ bắt đầu (BR-16, BR-49)', async () => {
  const viewer = await createAccount();
  const token = await login(viewer);
  const mine = await createEvent({ mode: 'online', online: ONLINE });
  const other = await createEvent({ mode: 'online', online: ONLINE });
  await register(mine, viewer);
  await register(other, await createAccount());
  const response = await list({}, { token, withHeaders: true });
  assert.equal(response.status, 200);
  const mineResult = response.body.find((event) => event._id === String(mine._id));
  const otherResult = response.body.find((event) => event._id === String(other._id));
  assert.equal(mineResult.isRegistered, true);
  assert.deepEqual(mineResult.online, { platform: ONLINE.platform, guide: ONLINE.guide });
  assert.equal(otherResult.isRegistered, false);
  assert.deepEqual(otherResult.online, { platform: ONLINE.platform });
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('người tạo và admin thấy đủ thông tin online của sự kiện đang mở (BR-16, BR-49)', async () => {
  await createEvent({ mode: 'online', online: ONLINE });
  const admin = await createAccount({ role: 'admin' });
  for (const user of [owner, admin]) {
    const response = await list({}, { token: await login(user) });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body[0].online, ONLINE);
    assert.equal(response.body[0].isRegistered, false);
  }
});

test('optionalAuth coi token rác/hết hạn, user bị khoá/xoá là khách và ẩn thông tin riêng (BR-02, BR-08, BR-16)', async () => {
  const viewer = await createAccount();
  const token = await login(viewer);
  const event = await createEvent({ mode: 'online', online: ONLINE });
  await register(event, viewer);
  const { id, sessionId } = jwt.decode(token);
  const expired = jwt.sign({ id, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  viewer.set({ lockedAt: new Date() });
  await viewer.save();
  for (const candidate of ['abc', expired, token]) {
    const response = await list({}, { token: candidate });
    assert.equal(response.status, 200);
    assert.equal(response.body[0].isRegistered, false);
    assert.deepEqual(response.body[0].online, { platform: ONLINE.platform });
  }
  await User.deleteOne({ _id: viewer._id });
  const response = await list({}, { token });
  assert.equal(response.status, 200);
  assert.equal(response.body[0].isRegistered, false);
  assert.deepEqual(response.body[0].online, { platform: ONLINE.platform });
});

test('không nhận danh tính, trạng thái hoặc giờ hiện tại từ query (BR-16, BR-29, BR-39, BR-47)', async () => {
  const viewer = await createAccount();
  const event = await createEvent({ mode: 'online', online: ONLINE });
  await register(event, viewer);
  await createEvent({ regCloseAt: new Date(Date.now() - HOUR) });
  const response = await list({ userId: String(viewer._id), viewer: String(owner._id), role: 'admin', status: 'closed', now: '2099-01-01' });
  assert.equal(response.status, 200);
  assert.deepEqual(ids(response), [String(event._id)]);
  assert.equal(response.body[0].status, 'open');
  assert.equal(response.body[0].isRegistered, false);
  assert.deepEqual(response.body[0].online, { platform: ONLINE.platform });
});

test('số chỗ đọc từ đăng ký hiện tại: hết chỗ thì ẩn, huỷ đăng ký thì xuất hiện lại (BR-27, BR-39)', async () => {
  const event = await createEvent({ capacity: 1 });
  const registration = await register(event, await createAccount());
  assert.deepEqual(await list(), { status: 200, body: [] });
  await registration.deleteOne();
  const response = await list();
  assert.equal(response.status, 200);
  assert.deepEqual(ids(response), [String(event._id)]);
  assert.equal(response.body[0].registeredCount, 0);
});
