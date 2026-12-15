// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
const test = require('node:test');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Ảnh QR vé (BR-53) sinh trong lúc test ghi ra thư mục tạm, không lẫn vào backend/qrs
process.env.QR_DIR ??= require('path').join(require('os').tmpdir(), 'event-manager-test-qrs');

let baseUrl;

function setup() {
  let mongo;
  let server;

  test.before(async () => {
    process.env.JWT_SECRET = 'test-secret';
    // Windows có thể khởi động mongod chậm khi máy đang build frontend.
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 30_000 } });
    await mongoose.connect(mongo.getUri());
    const app = require('../app');
    // BR-05: chờ index email unique trước khi kiểm tra đăng ký trùng.
    await require('../models/User').init();
    await require('../models/RefreshSession').init();
    await new Promise((resolve) => {
      server = app.listen(0, resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  test.beforeEach(async () => {
    await Promise.all(
      Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
    );
  });

  test.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });
}

async function api(method, route, { token, body, cookie, headers: extraHeaders = {}, withHeaders = false } = {}) {
  const headers = { ...extraHeaders };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  const response = await fetch(`${baseUrl}/api${route}`, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = { status: response.status, body: await response.json() };
  if (withHeaders) {
    result.cookie = response.headers.get('set-cookie');
    result.headers = response.headers;
  }
  return result;
}

module.exports = { setup, api };
