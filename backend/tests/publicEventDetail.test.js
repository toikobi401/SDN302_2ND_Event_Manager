// Chủ sở hữu: TV1 — GET /api/public/events/:id (BR-02, BR-16, BR-18, BR-27, BR-29, BR-49).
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
const ONLINE = { platform: 'Zoom', link: 'https://zoom.us/j/private', meetingId: 'meeting-id', password: 'meeting-password', guide: 'Hướng dẫn riêng' };
const GUIDE_ONLY = { platform: ONLINE.platform, guide: ONLINE.guide };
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

function timing(status) {
  const now = Date.now();
  const at = (hours) => new Date(now + hours * HOUR);
  if (status === 'not_open') return { regOpenAt: at(1), regCloseAt: at(2) };
  if (status === 'closed') return { regCloseAt: at(-1) };
  if (status === 'ongoing') return { regCloseAt: at(-2), startTime: at(-1), endTime: at(1) }; // BR-50: Đóng ĐK < Bắt đầu
  if (status === 'ended') return { regCloseAt: at(-3), startTime: at(-2), endTime: at(-1) };
  return {};
}

async function createEvent(data = {}) {
  const now = Date.now();
  return Event.create({
    title: 'Chi tiết sự kiện', description: 'Mô tả sự kiện', category: 'Workshop', mode: 'offline', location: 'Phòng 101',
    capacity: 10, createdBy: owner._id,
    regOpenAt: new Date(now - 24 * HOUR), regCloseAt: new Date(now + 24 * HOUR),
    startTime: new Date(now + 48 * HOUR), endTime: new Date(now + 50 * HOUR), ...data,
  });
}

async function register(event, user) {
  return Registration.create({ event: event._id, user: user._id, phone: '0912345678', note: 'Ghi chú riêng' });
}
const detail = (event, options) => api('GET', `/public/events/${event._id}`, options);

test.beforeEach(async () => { owner = await createAccount({ name: 'Người tổ chức' }); });

test('khách xem chi tiết offline: JSON chung, chỉ tên người tạo, không dữ liệu nội bộ (BR-02, BR-06)', async () => {
  const event = await createEvent({ coverImage: '/uploads/cover.png' });
  const response = await detail(event, { withHeaders: true });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    _id: String(event._id), title: event.title, description: event.description, category: event.category,
    startTime: event.startTime.toISOString(), endTime: event.endTime.toISOString(),
    regOpenAt: event.regOpenAt.toISOString(), regCloseAt: event.regCloseAt.toISOString(),
    mode: 'offline', location: event.location, capacity: event.capacity, registeredCount: 0,
    coverUrl: event.coverImage, createdBy: { _id: String(owner._id), name: owner.name }, status: 'open', isRegistered: false, isOrganizer: false,
  });
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('chi tiết công khai xem được đủ 6 trạng thái, không bị giới hạn chỉ open (BR-02, BR-27)', async () => {
  const participant = await createAccount();
  for (const status of ['not_open', 'open', 'full', 'closed', 'ongoing', 'ended']) {
    const event = await createEvent({ ...timing(status), capacity: status === 'full' ? 1 : 10 });
    if (status === 'full') await register(event, participant);
    const response = await detail(event);
    assert.equal(response.status, 200);
    assert.equal(response.body._id, String(event._id));
    assert.equal(response.body.status, status);
    assert.equal(response.body.registeredCount, status === 'full' ? 1 : 0);
    assert.equal(response.body.coverUrl, null);
  }
});

test('id sai định dạng hoặc không tồn tại trả 404 theo BR-18', async () => {
  for (const id of ['abc', '000000000000000000000000', 'zzzzzzzzzzzzzzzzzzzzzzzz']) {
    assert.deepEqual(await api('GET', `/public/events/${id}`), { status: 404, body: { message: 'Không tìm thấy' } });
  }
});

test('khách và user chưa đăng ký chỉ thấy nền tảng online ở mọi giai đoạn (BR-16, BR-49)', async () => {
  const viewer = await createAccount();
  const token = await login(viewer);
  for (const status of ['open', 'ongoing', 'ended']) {
    const event = await createEvent({ mode: 'online', online: ONLINE, ...timing(status) });
    for (const candidate of [undefined, token]) {
      const response = await detail(event, { token: candidate });
      assert.equal(response.status, 200);
      assert.deepEqual(response.body.online, { platform: ONLINE.platform });
      assert.equal(response.body.isRegistered, false);
      assert.equal(response.body.location, undefined);
    }
  }
});

test('người đã đăng ký trước giờ bắt đầu chỉ nhận hướng dẫn, không nhận link/mật khẩu/Meeting ID (BR-49)', async () => {
  const viewer = await createAccount();
  const event = await createEvent({ mode: 'online', online: ONLINE });
  await register(event, viewer);
  const response = await detail(event, { token: await login(viewer), withHeaders: true });
  assert.equal(response.status, 200);
  assert.equal(response.body.isRegistered, true);
  assert.deepEqual(response.body.online, GUIDE_ONLY);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('người đã đăng ký khi đang diễn ra nhận đủ thông tin vào phòng họp (BR-49)', async () => {
  const viewer = await createAccount();
  const event = await createEvent({ mode: 'online', online: ONLINE, ...timing('ongoing') });
  await register(event, viewer);
  const response = await detail(event, { token: await login(viewer) });
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ongoing');
  assert.equal(response.body.isRegistered, true);
  assert.deepEqual(response.body.online, ONLINE);
});

test('sau kết thúc người đã đăng ký không còn nhận link/mật khẩu/Meeting ID (BR-49)', async () => {
  const viewer = await createAccount();
  const event = await createEvent({ mode: 'online', online: ONLINE, ...timing('ended') });
  await register(event, viewer);
  const response = await detail(event, { token: await login(viewer) });
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ended');
  assert.equal(response.body.isRegistered, true);
  assert.deepEqual(response.body.online, GUIDE_ONLY);
});

test('biên BR-49: hiện link đúng giờ bắt đầu và ẩn đúng giờ kết thúc theo server', async (t) => {
  const viewer = await createAccount();
  const token = await login(viewer);
  const now = Date.now();
  const start = now + 60_000;
  const end = now + 120_000;
  const event = await createEvent({ mode: 'online', online: ONLINE, regCloseAt: new Date(start - 30_000), startTime: new Date(start), endTime: new Date(end) });
  await register(event, viewer);
  t.mock.timers.enable({ apis: ['Date'], now });
  for (const [time, status, online] of [[start - 1, 'closed', GUIDE_ONLY], // BR-50: trước giờ bắt đầu đăng ký đã đóng
     [start, 'ongoing', ONLINE], [end - 1, 'ongoing', ONLINE], [end, 'ended', GUIDE_ONLY]]) {
    t.mock.timers.setTime(time);
    const response = await detail(event, { token });
    assert.equal(response.status, 200);
    assert.equal(response.body.status, status);
    assert.equal(response.body.isRegistered, true);
    assert.deepEqual(response.body.online, online);
  }
});

test('người tạo và admin luôn nhận đủ thông tin online trước/trong/sau sự kiện (BR-16, BR-49)', async () => {
  const admin = await createAccount({ role: 'admin' });
  const tokens = [await login(owner), await login(admin)];
  for (const status of ['open', 'ongoing', 'ended']) {
    const event = await createEvent({ mode: 'online', online: ONLINE, ...timing(status) });
    for (const token of tokens) {
      const response = await detail(event, { token });
      assert.equal(response.status, 200);
      assert.deepEqual(response.body.online, ONLINE);
      assert.equal(response.body.isRegistered, false);
    }
  }
});

test('đếm đúng event và isRegistered đúng người xem, thay đổi ngay sau đăng ký/huỷ (BR-27, BR-39)', async () => {
  const viewer = await createAccount();
  const other = await createAccount();
  const token = await login(viewer);
  const event = await createEvent({ capacity: 2 });
  const otherEvent = await createEvent();
  await register(otherEvent, viewer);
  await register(event, other);
  let response = await detail(event, { token });
  assert.equal(response.body.registeredCount, 1);
  assert.equal(response.body.isRegistered, false);
  const registration = await register(event, viewer);
  response = await detail(event, { token });
  assert.equal(response.body.registeredCount, 2);
  assert.equal(response.body.isRegistered, true);
  assert.equal(response.body.status, 'full');
  await registration.deleteOne();
  response = await detail(event, { token });
  assert.equal(response.body.registeredCount, 1);
  assert.equal(response.body.isRegistered, false);
  assert.equal(response.body.status, 'open');
});

test('token rác/hết hạn, tài khoản bị khoá/xoá được coi là khách và không thấy thông tin riêng (BR-08, BR-16)', async () => {
  const viewer = await createAccount();
  const token = await login(viewer);
  const event = await createEvent({ mode: 'online', online: ONLINE, ...timing('ongoing') });
  await register(event, viewer);
  const { id, sessionId } = jwt.decode(token);
  const expired = jwt.sign({ id, sessionId }, process.env.JWT_SECRET, { expiresIn: -1 });
  viewer.set({ lockedAt: new Date() });
  await viewer.save();
  for (const candidate of ['abc', expired, token]) {
    const response = await detail(event, { token: candidate });
    assert.equal(response.status, 200);
    assert.equal(response.body.isRegistered, false);
    assert.deepEqual(response.body.online, { platform: ONLINE.platform });
  }
  await User.deleteOne({ _id: viewer._id });
  const response = await detail(event, { token });
  assert.equal(response.status, 200);
  assert.equal(response.body.isRegistered, false);
  assert.deepEqual(response.body.online, { platform: ONLINE.platform });
});

test('bỏ qua id, danh tính, quyền, trạng thái và giờ do query tự khai (BR-16, BR-29, BR-47)', async () => {
  const viewer = await createAccount();
  const event = await createEvent({ mode: 'online', online: ONLINE });
  const otherEvent = await createEvent();
  await register(event, viewer);
  const query = new URLSearchParams({ id: String(otherEvent._id), userId: String(viewer._id), viewer: String(owner._id), role: 'admin', isRegistered: 'true', status: 'ongoing', now: '2099-01-01' });
  const response = await api('GET', `/public/events/${event._id}?${query}`);
  assert.equal(response.status, 200);
  assert.equal(response.body._id, String(event._id));
  assert.equal(response.body.status, 'open');
  assert.equal(response.body.isRegistered, false);
  assert.deepEqual(response.body.online, { platform: ONLINE.platform });
});

test('admin bị hạ quyền trong DB không còn xem thông tin online riêng bằng JWT cũ (BR-08, BR-16)', async () => {
  const admin = await createAccount({ role: 'admin' });
  const token = await login(admin);
  const event = await createEvent({ mode: 'online', online: ONLINE });
  assert.deepEqual((await detail(event, { token })).body.online, ONLINE);
  admin.set({ role: 'user' });
  await admin.save();
  const response = await detail(event, { token });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.online, { platform: ONLINE.platform });
});

test('route /events/open vẫn trả danh sách, không bị coi là :id (BR-39)', async () => {
  const event = await createEvent();
  const response = await api('GET', '/public/events/open');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));
  assert.deepEqual(response.body.map((item) => item._id), [String(event._id)]);
});
