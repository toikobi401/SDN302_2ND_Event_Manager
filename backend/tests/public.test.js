// Chủ sở hữu: TV1 — GET /api/public/categories (BR-17).
const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const app = require('../app');
const authService = require('../services/authService');
const { CATEGORIES } = require('../constants/categories');

let server;
let baseUrl;

// API danh mục không cần MongoDB; test qua app thật, không mở kết nối DB.
test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/public/categories`;
});
test.after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function getCategories({ query = '', token } = {}) {
  const response = await fetch(baseUrl + query, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return { status: response.status, body: await response.json(), headers: response.headers };
}

test('khách nhận 200 cùng 6 danh mục và màu đúng thứ tự trong constants (BR-17)', async () => {
  const response = await getCategories();
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, CATEGORIES);
  assert.equal(response.body.length, 6);
  assert.equal(new Set(response.body.map((category) => category.name)).size, 6);
  for (const category of response.body) {
    assert.deepEqual(Object.keys(category).sort(), ['color', 'name']);
    assert.match(category.color, /^#[0-9A-Fa-f]{6}$/);
  }
  assert.match(response.headers.get('content-type'), /^application\/json/);
  assert.equal(response.headers.get('set-cookie'), null);
});

test('query không lọc, đổi màu hay sửa nguồn danh mục dùng chung (BR-17)', async () => {
  const before = structuredClone(CATEGORIES);
  const response = await getCategories({ query: '?name=Kh%C3%A1c&color=%23ffffff&role=admin' });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, before);
  assert.deepEqual(CATEGORIES, before);
  assert.deepEqual((await getCategories()).body, before);
});

test('token rác hoặc hết hạn không chặn API danh mục công khai (BR-17)', async () => {
  const expired = jwt.sign({ id: '000000000000000000000001', sessionId: '000000000000000000000002' },
    'categories-test-secret', { expiresIn: -1 });
  for (const token of ['abc', expired]) {
    const response = await getCategories({ token });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, CATEGORIES);
  }
});

test('danh mục không gọi xác thực hay kết nối DB dù request gửi JWT (BR-17)', async (t) => {
  const authenticate = t.mock.method(authService, 'authenticate', () => null);
  for (const role of ['user', 'admin']) {
    const token = jwt.sign({ id: '000000000000000000000001', sessionId: '000000000000000000000002', role },
      'categories-test-secret', { expiresIn: '15m' });
    const response = await getCategories({ token });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, CATEGORIES);
  }
  assert.equal(authenticate.mock.callCount(), 0);
  assert.equal(mongoose.connection.readyState, 0);
});
