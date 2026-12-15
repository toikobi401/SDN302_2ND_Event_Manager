const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

const auth = require('../middleware/auth');
auth.auth = async (req, res, next) => {
  const id = req.headers['x-user-id'];
  if (!id) return res.status(401).json({ message: 'Vui lòng đăng nhập' });
  const user = await User.findById(id);
  if (!user) return res.status(401).json({ message: 'Vui lòng đăng nhập' });
  req.user = user;
  next();
};

delete require.cache[require.resolve('../app')];
const app = require('../app');

let mem;
let server;
let url;

const future = (hours = 24) => new Date(Date.now() + hours * 3600e3);
const eventBody = (title, offset = 24) => ({
  title,
  description: 'Mô tả',
  category: 'Hội thảo',
  startTime: future(offset),
  endTime: future(offset + 2),
  regOpenAt: future(1),
  regCloseAt: future(offset - 1),
  mode: 'offline',
  location: 'Phòng A',
  capacity: 10,
});

async function api(method, path, user, body) {
  const headers = { 'x-user-id': user._id.toString() };
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(url + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

async function createUser(name, role = 'user') {
  return User.create({
    name,
    email: `${name.toLowerCase()}-${Date.now()}-${Math.random()}@x.com`,
    password: '123456',
    role,
  });
}

test.before(async () => {
  mem = await MongoMemoryServer.create();
  await mongoose.connect(mem.getUri());
  await Promise.all([User.init(), Event.init(), Registration.init()]);
  server = await new Promise((resolve) => {
    const value = app.listen(0, () => resolve(value));
  });
  url = `http://127.0.0.1:${server.address().port}`;
});

test.beforeEach(async () => {
  await Promise.all([
    User.deleteMany(),
    Event.deleteMany(),
    Registration.deleteMany(),
  ]);
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  await mem.stop();
});

test('bỏ giới hạn 3: user tạo được 4 sự kiện', async () => {
  const owner = await createUser('Owner');
  for (let i = 1; i <= 4; i += 1) {
    const result = await api('POST', '/api/events', owner, eventBody(`Sự kiện ${i}`));
    assert.equal(result.status, 201);
  }
  assert.equal(await Event.countDocuments({ createdBy: owner._id }), 4);
});

test('GET sắp xếp theo startTime tăng dần và trả createdBy.name', async () => {
  const owner = await createUser('Owner');
  for (const offset of [48, 24, 36]) {
    await api('POST', '/api/events', owner, eventBody(`E-${offset}`, offset));
  }
  const result = await api('GET', '/api/events', owner);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.map((event) => event.title), ['E-24', 'E-36', 'E-48']);
  assert.equal(result.body[0].createdBy.name, 'Owner');
});

test('PUT bỏ qua createdBy và chỉ nhận trường cho phép', async () => {
  const owner = await createUser('Owner');
  const other = await createUser('Other');
  const created = await api('POST', '/api/events', owner, eventBody('Cũ'));
  const result = await api('PUT', `/api/events/${created.body._id}`, owner, {
    title: 'Mới',
    createdBy: other._id,
    participants: [other._id],
  });
  assert.equal(result.status, 200);
  assert.equal(result.body.title, 'Mới');
  assert.equal(result.body.createdBy._id, owner._id.toString());
  const stored = await Event.findById(created.body._id);
  assert.equal(stored.createdBy.toString(), owner._id.toString());
});

test('PUT endTime <= startTime → 400; id sai → 404', async () => {
  const owner = await createUser('Owner');
  const created = await api('POST', '/api/events', owner, eventBody('E'));
  const invalidTime = await api('PUT', `/api/events/${created.body._id}`, owner, {
    endTime: created.body.startTime,
  });
  assert.equal(invalidTime.status, 400);
  assert.equal((await api('PUT', '/api/events/abc', owner, { title: 'A' })).status, 404);
  assert.equal((await api('PUT', '/api/events/507f1f77bcf86cd799439011', owner, { title: 'A' })).status, 404);
});

test('user khác không sửa/xoá; admin sửa/xoá được', async () => {
  const owner = await createUser('Owner');
  const other = await createUser('Other');
  const admin = await createUser('Admin', 'admin');
  const created = await api('POST', '/api/events', owner, eventBody('E'));
  assert.equal((await api('PUT', `/api/events/${created.body._id}`, other, { title: 'X' })).status, 403);
  assert.equal((await api('DELETE', `/api/events/${created.body._id}`, other)).status, 403);
  assert.equal((await api('PUT', `/api/events/${created.body._id}`, admin, { title: 'Admin' })).status, 200);
  assert.equal((await api('DELETE', `/api/events/${created.body._id}`, admin)).status, 200);
});

test('xoá sự kiện thì xoá luôn lượt đăng ký', async () => {
  const owner = await createUser('Owner');
  const participant = await createUser('Participant');
  const created = await api('POST', '/api/events', owner, eventBody('E'));
  await Registration.create({
    event: created.body._id,
    user: participant._id,
    phone: '0901234567',
  });
  assert.equal((await api('DELETE', `/api/events/${created.body._id}`, owner)).status, 200);
  assert.equal(await Event.countDocuments({ _id: created.body._id }), 0);
  assert.equal(await Registration.countDocuments({ event: created.body._id }), 0);
});

test('gia hạn Đóng ĐK được; sửa lùi bị từ chối', async () => {
  const owner = await createUser('Owner');
  const created = await api('POST', '/api/events', owner, eventBody('E'));
  const oldClose = created.body.regCloseAt;
  const extend = await api('PUT', `/api/events/${created.body._id}`, owner, {
    regCloseAt: future(23.5),
  });
  assert.equal(extend.status, 200);
  assert.ok(new Date(extend.body.regCloseAt) > new Date(oldClose));
  const rollback = await api('PUT', `/api/events/${created.body._id}`, owner, {
    regCloseAt: oldClose,
  });
  assert.equal(rollback.status, 400);
});

test('đóng sớm chỉ khi đăng ký đang mở', async () => {
  const owner = await createUser('Owner');
  const body = eventBody('E');
  body.regOpenAt = new Date(Date.now() - 3600e3);
  const created = await api('POST', '/api/events', owner, body);
  const result = await api('POST', `/api/events/${created.body._id}/close`, owner);
  assert.equal(result.status, 200);
  assert.ok(new Date(result.body.regCloseAt) <= new Date());
});
