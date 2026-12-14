// Model Registration (BR-32, BR-38) và câu báo lỗi khi đăng ký trùng
const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Registration = require('../models/Registration');
const { errorHandler } = require('../app');

let mem;
test.before(async () => { mem = await MongoMemoryServer.create(); await mongoose.connect(mem.getUri()); await Registration.init(); });
test.after(async () => { await mongoose.disconnect(); await mem.stop(); });

const ids = () => ({ event: new mongoose.Types.ObjectId(), user: new mongoose.Types.ObjectId() });
const msg = async (doc) => Object.values((await doc.validate().then(() => ({ errors: {} }), (e) => e)).errors).map((e) => e.message);

test('SĐT có dấu cách / chấm được chuẩn hoá về 10 chữ số', async () => {
  const r = await Registration.create({ ...ids(), phone: '0901 234.567', note: '  Mang laptop  ' });
  assert.equal(r.phone, '0901234567');
  assert.equal(r.note, 'Mang laptop');
  assert.ok(r.createdAt instanceof Date);
});

test('SĐT sai định dạng hoặc thiếu → lỗi tiếng Việt', async () => {
  for (const phone of ['123456789', '1901234567', '09012345678', '090123456a']) {
    assert.deepEqual(await msg(new Registration({ ...ids(), phone })), ['Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0']);
  }
  assert.deepEqual(await msg(new Registration({ ...ids() })), ['Vui lòng nhập số điện thoại']);
});

test('ghi chú quá 300 ký tự → lỗi', async () => {
  assert.deepEqual(await msg(new Registration({ ...ids(), phone: '0901234567', note: 'x'.repeat(301) })), ['Ghi chú tối đa 300 ký tự']);
});

test('đăng ký trùng (event, user) → 409 "Bạn đã đăng ký sự kiện này"', async () => {
  const k = ids();
  await Registration.create({ ...k, phone: '0901234567' });
  const err = await Registration.create({ ...k, phone: '0901234567' }).catch((e) => e);
  assert.equal(err.code, 11000);
  let out;
  errorHandler(err, {}, { status(c) { out = { c }; return this; }, json(b) { out.b = b; } });
  assert.deepEqual(out, { c: 409, b: { message: 'Bạn đã đăng ký sự kiện này' } });
});
