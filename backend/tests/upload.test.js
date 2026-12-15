// Upload ảnh bìa (BR-10): middleware/upload.js + error handler trong app.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const express = require('express');
const app = require('../app');
const { uploadCover, removeUpload, UPLOAD_DIR } = require('../middleware/upload');

const t = express();
t.post('/t', uploadCover, (req, res) => res.json({ cover: req.body.coverImage ?? null, title: req.body.title }));
t.post('/fail', uploadCover, () => { const e = new Error('Không có quyền'); e.status = 403; throw e; });
t.use(app); // để có /uploads tĩnh
t.use(app.errorHandler);

let url, server;
const files = () => (fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR).filter((f) => f !== '.gitkeep') : []);
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6300010000050001a5f645400000000049454e44ae426082', 'hex');
const post = (route, file, type, name = 'cover', extra = {}) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(extra)) fd.append(k, v);
  if (file) fd.append(name, new Blob([file], { type }), 'anh' + (type === 'image/png' ? '.png' : '.bin'));
  return fetch(url + route, { method: 'POST', body: fd }).then(async (r) => ({ status: r.status, body: await r.json() }));
};

test.before(() => new Promise((ok) => { server = t.listen(0, () => { url = 'http://127.0.0.1:' + server.address().port; ok(); }); }));
test.after(() => server.close());

test('PNG hợp lệ: lưu vào uploads, trả đường dẫn /uploads/<uuid>.png, xem lại được qua /uploads', async () => {
  const before = files().length;
  const r = await post('/t', PNG, 'image/png', 'cover', { title: 'Hội thảo' });
  assert.equal(r.status, 200);
  assert.match(r.body.cover, /^\/uploads\/[0-9a-f-]{36}\.png$/);
  assert.equal(r.body.title, 'Hội thảo');
  assert.equal(files().length, before + 1);
  const img = await fetch(url + r.body.cover);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  fs.rmSync(path.join(UPLOAD_DIR, path.basename(r.body.cover)));
});

test('không gửi ảnh: vẫn cho qua, coverImage để trống', async () => {
  const r = await post('/t', null, null, 'cover', { title: 'Không ảnh' });
  assert.deepEqual(r, { status: 200, body: { cover: null, title: 'Không ảnh' } });
});

test('sai loại file → 400, không lưu gì', async () => {
  const before = files().length;
  const r = await post('/t', Buffer.from('hello'), 'text/plain');
  assert.deepEqual(r, { status: 400, body: { message: 'Ảnh bìa phải là JPG hoặc PNG' } });
  assert.equal(files().length, before);
});

test('quá 2 MB → 400, không để lại file dở', async () => {
  const before = files().length;
  const r = await post('/t', Buffer.alloc(2 * 1024 * 1024 + 1), 'image/png');
  assert.deepEqual(r, { status: 400, body: { message: 'Ảnh bìa tối đa 2 MB' } });
  assert.equal(files().length, before);
});

test('gửi sai tên trường → 400', async () => {
  const r = await post('/t', PNG, 'image/png', 'image');
  assert.equal(r.status, 400);
});

test('upload xong nhưng handler báo lỗi → error handler xoá ảnh vừa lưu', async () => {
  const before = files().length;
  const r = await post('/fail', PNG, 'image/png');
  assert.equal(r.status, 403);
  await new Promise((ok) => setTimeout(ok, 50)); // fs.rm bất đồng bộ
  assert.equal(files().length, before);
});

test('/uploads không lộ file ẩn, không liệt kê thư mục', async () => {
  assert.notEqual((await fetch(url + '/uploads/.gitkeep')).status, 200);
  assert.notEqual((await fetch(url + '/uploads/')).status, 200);
});

test('removeUpload không xoá ảnh của dữ liệu mẫu (sample-*), vẫn xoá ảnh người dùng upload', async () => {
  const sample = path.join(UPLOAD_DIR, 'sample-test-giu-lai.jpg'), own = path.join(UPLOAD_DIR, 'test-xoa-di.png');
  fs.writeFileSync(sample, 'x'); fs.writeFileSync(own, 'x');
  removeUpload('/uploads/sample-test-giu-lai.jpg'); removeUpload('/uploads/test-xoa-di.png');
  await new Promise((ok) => setTimeout(ok, 50));
  assert.ok(fs.existsSync(sample));
  assert.ok(!fs.existsSync(own));
  fs.rmSync(sample);
});
