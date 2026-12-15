// Chủ sở hữu: TV3 — xem docs/phan-cong-nghiep-vu.md
// Thay src/api.js trong test giao diện: chuyển các endpoint đã nối API thật sang API giả (src/mocks/api.js),
// trả về { data } như axios. Endpoint nào chưa khai báo ở đây thì báo lỗi ngay để test lộ ra.
// Dùng: jest.mock('../api', () => require('../testing/fakeApi'));
import * as mock from '../mocks/api';

const routes = [
  ['get', /^\/events\/mine$/, () => mock.mineEvents()],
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
export default api;
