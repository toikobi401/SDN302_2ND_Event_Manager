// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Thay src/api.js trong test giao diện: chuyển các endpoint đã nối API thật sang API giả (src/mocks/api.js),
// trả về { data } như axios. Endpoint nào chưa khai báo ở đây thì báo lỗi ngay để test lộ ra.
// Dùng: jest.mock('../api', () => require('../testing/fakeApi'));
import * as mock from '../mocks/api';

// FormData của EventForm → (body, file) như hàm mock nhận
function fromForm(fd) {
  const body = { online: {} };
  let file = null;
  for (const [k, v] of fd.entries()) {
    const m = /^online\[(\w+)\]$/.exec(k);
    if (m) body.online[m[1]] = v; else if (k === 'cover') file = v; else body[k] = v;
  }
  return [body, file];
}

const routes = [
  ['get', /^\/public\/categories$/, () => mock.getCategories()],
  ['get', /^\/public\/events\/open$/, (m, cfg) => mock.getOpenEvents(cfg?.params)],
  ['get', /^\/public\/events\/([^/]+)$/, (m) => mock.getEvent(m[1])],
  ['get', /^\/users$/, () => mock.listUsers()],
  ['patch', /^\/users\/([^/]+)\/lock$/, (m) => mock.lockUser(m[1])],
  ['patch', /^\/users\/([^/]+)\/unlock$/, (m) => mock.unlockUser(m[1])],
  ['delete', /^\/users\/([^/]+)$/, (m) => mock.deleteUser(m[1])],
  ['get', /^\/events\/mine$/, () => mock.mineEvents()],
  ['get', /^\/events$/, (m, cfg) => mock.listEvents(cfg?.params)],
  ['post', /^\/events$/, (m, fd) => mock.createEvent(...fromForm(fd))],
  ['put', /^\/events\/([^/]+)$/, (m, fd) => mock.updateEvent(m[1], ...fromForm(fd))],
  ['delete', /^\/events\/([^/]+)$/, (m) => mock.deleteEvent(m[1])],
  ['post', /^\/events\/([^/]+)\/close$/, (m) => mock.closeRegistration(m[1])],
  ['get', /^\/registrations\/mine$/, (m, cfg) => mock.myRegistrations({ tab: cfg?.params?.tab })],
  ['get', /^\/events\/([^/]+)\/participants$/, (m) => mock.getParticipants(m[1])],
  ['post', /^\/events\/([^/]+)\/register$/, (m, body) => mock.register(m[1], body)],
  ['put', /^\/events\/([^/]+)\/register$/, (m, body) => mock.updateRegistration(m[1], body)],
  ['delete', /^\/events\/([^/]+)\/register$/, (m) => mock.cancelRegistration(m[1])],
];

const call = (method) => async (url, arg) => {
  for (const [verb, re, fn] of routes) {
    const m = verb === method && re.exec(url);
    if (m) return { data: await fn(m, arg) };
  }
  throw new Error(`fakeApi: chưa khai báo ${method.toUpperCase()} ${url}`);
};

const api = { get: call('get'), post: call('post'), put: call('put'), patch: call('patch'), delete: call('delete') };
export const errMsg = (err) => err.response?.data?.message || 'Có lỗi xảy ra';
export const assetUrl = (value) => value ? new URL(value, 'http://localhost:5000/api').href : null;
export default api;
