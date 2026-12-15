// Chủ sở hữu: TV1 — BR-08: kiểm tra interceptor với Axios thật, adapter giả lập HTTP.
jest.mock('axios', () => jest.requireActual('axios/dist/browser/axios.cjs'));
import axios from 'axios';
import api, { assetUrl, authApi, authenticateSession, clearSession, logoutSession, refreshSession } from './api';

const ok = (config, data = {}) => ({ status: 200, statusText: 'OK', data, headers: {}, config });
const denied = (config, status = 401, message = 'Vui lòng đăng nhập') => Promise.reject(new axios.AxiosError(
  message, 'ERR_BAD_REQUEST', config, null, { status, data: { message }, headers: {}, config },
));
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

beforeEach(() => {
  clearSession();
  localStorage.setItem('token', 'expired');
});

test('401 tự refresh rồi gửi lại request ban đầu với token mới và cookie credentials', async () => {
  api.defaults.adapter = jest.fn((config) => config.headers.Authorization === 'Bearer fresh'
    ? Promise.resolve(ok(config, { events: ['E1'] })) : denied(config));
  authApi.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config, { token: 'fresh', user: { name: 'Lâm' } })));
  const response = await api.get('/events', { params: { tab: 'upcoming' } });
  expect(response.data.events).toEqual(['E1']);
  expect(api.defaults.adapter).toHaveBeenCalledTimes(2);
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
  expect(authApi.defaults.adapter.mock.calls[0][0].url).toBe('/auth/refresh');
  expect(authApi.defaults.adapter.mock.calls[0][0].withCredentials).toBe(true);
  expect(api.defaults.adapter.mock.calls[1][0].params).toEqual({ tab: 'upcoming' });
  expect(localStorage.getItem('token')).toBe('fresh');
});

test('nhiều request hết hạn cùng lúc chỉ gọi refresh một lần', async () => {
  const gate = deferred();
  api.defaults.adapter = jest.fn((config) => config.headers.Authorization === 'Bearer fresh'
    ? Promise.resolve(ok(config, config.url)) : denied(config));
  authApi.defaults.adapter = jest.fn(async (config) => {
    await gate.promise;
    return ok(config, { token: 'fresh', user: { name: 'Lâm' } });
  });
  const requests = [api.get('/events'), api.get('/auth/me'), api.get('/registrations/mine')];
  // Đợi cho cả ba request đi vào response interceptor trước khi trả refresh.
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
  gate.resolve();
  expect((await Promise.all(requests)).map((response) => response.status)).toEqual([200, 200, 200]);
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
});

test('401 đến muộn dùng token đã refresh, không đổi cookie thêm lần nữa', async () => {
  const gate = deferred();
  let delayedConfig;
  api.defaults.adapter = jest.fn(async (config) => {
    if (config.headers.Authorization === 'Bearer fresh') return ok(config);
    if (config.url === '/late') { delayedConfig = config; await gate.promise; }
    return denied(config);
  });
  authApi.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config, { token: 'fresh' })));
  const late = api.get('/late');
  await api.get('/early');
  expect(delayedConfig).toBeDefined();
  gate.resolve();
  await late;
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
});

test('refresh hết hạn: xoá access token và dừng, không lặp vô hạn', async () => {
  api.defaults.adapter = jest.fn((config) => denied(config));
  authApi.defaults.adapter = jest.fn((config) => denied(config));
  await expect(api.get('/events')).rejects.toMatchObject({ response: { status: 401 } });
  expect(api.defaults.adapter).toHaveBeenCalledTimes(1);
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem('token')).toBeNull();
});

test('request thử lại vẫn 401: dừng sau một lần, xoá phiên', async () => {
  api.defaults.adapter = jest.fn((config) => denied(config));
  authApi.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config, { token: 'fresh' })));
  await expect(api.get('/events')).rejects.toMatchObject({ response: { status: 401 } });
  expect(api.defaults.adapter).toHaveBeenCalledTimes(2);
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem('token')).toBeNull();
});

test('403 quyền truy cập không gọi refresh; tài khoản bị khoá thì xoá phiên', async () => {
  api.defaults.adapter = jest.fn((config) => denied(config, 403, 'Không có quyền'));
  authApi.defaults.adapter = jest.fn();
  await expect(api.get('/users')).rejects.toMatchObject({ response: { status: 403 } });
  expect(authApi.defaults.adapter).not.toHaveBeenCalled();
  expect(localStorage.getItem('token')).toBe('expired');
  api.defaults.adapter = (config) => denied(config, 403, 'Tài khoản đã bị khoá');
  await expect(api.get('/auth/me')).rejects.toMatchObject({ response: { status: 403 } });
  expect(localStorage.getItem('token')).toBeNull();
});

test('lỗi mạng khi refresh không tự xoá phiên', async () => {
  api.defaults.adapter = jest.fn((config) => denied(config));
  authApi.defaults.adapter = jest.fn((config) => Promise.reject(new axios.AxiosError('Network Error', 'ERR_NETWORK', config)));
  await expect(api.get('/events')).rejects.toMatchObject({ code: 'ERR_NETWORK' });
  expect(localStorage.getItem('token')).toBe('expired');
});

test('lỗi từ tài khoản cũ đến muộn không xoá token của lần đăng nhập mới', async () => {
  const gate = deferred();
  api.defaults.adapter = jest.fn(async (config) => {
    await gate.promise;
    return denied(config, 403, 'Tài khoản đã bị khoá');
  });
  const request = api.get('/events');
  await new Promise((resolve) => setTimeout(resolve, 0));
  localStorage.setItem('token', 'new-session');
  gate.resolve();
  await expect(request).rejects.toMatchObject({ response: { status: 403 } });
  expect(localStorage.getItem('token')).toBe('new-session');
});

test('login sai không refresh; login thành công lưu access token', async () => {
  authApi.defaults.adapter = jest.fn((config) => denied(config));
  await expect(authenticateSession('/auth/login', { email: 'lam@example.com', password: 'wrong' }))
    .rejects.toMatchObject({ response: { status: 401 } });
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
  authApi.defaults.adapter = (config) => Promise.resolve(ok(config, { token: 'login-token', user: { name: 'Lâm' } }));
  await authenticateSession('/auth/login', { email: 'lam@example.com', password: '123456' });
  expect(localStorage.getItem('token')).toBe('login-token');
});

test('logout chờ refresh xong rồi thu hồi phiên, không giữ lại token mới', async () => {
  const gate = deferred();
  authApi.defaults.adapter = jest.fn(async (config) => {
    if (config.url === '/auth/refresh') {
      await gate.promise;
      return ok(config, { token: 'fresh' });
    }
    return ok(config, { message: 'Đã đăng xuất' });
  });
  const refreshing = refreshSession();
  const loggingOut = logoutSession();
  gate.resolve();
  await Promise.all([refreshing, loggingOut]);
  expect(authApi.defaults.adapter.mock.calls.map(([config]) => config.url)).toEqual(['/auth/refresh', '/auth/logout']);
  expect(localStorage.getItem('token')).toBeNull();
});

const expiredJwt = () => `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) - 1 }))}.signature`;

test('JWT hết hạn được refresh trước GET optionalAuth, không gửi request thành khách (BR-08)', async () => {
  localStorage.setItem('token', expiredJwt());
  authApi.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config, { token: 'fresh' })));
  api.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config, { isRegistered: true })));
  const response = await api.get('/public/events/event-id');
  expect(response.data.isRegistered).toBe(true);
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
  expect(api.defaults.adapter).toHaveBeenCalledTimes(1);
  expect(api.defaults.adapter.mock.calls[0][0].headers.Authorization).toBe('Bearer fresh');
});

test('nhiều request có JWT hết hạn chờ chung một refresh trước khi gửi (BR-08)', async () => {
  localStorage.setItem('token', expiredJwt());
  const gate = deferred();
  authApi.defaults.adapter = jest.fn(async (config) => { await gate.promise; return ok(config, { token: 'fresh' }); });
  api.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config)));
  const requests = [api.get('/public/events/open'), api.get('/public/events/event-id')];
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(api.defaults.adapter).not.toHaveBeenCalled();
  gate.resolve();
  await Promise.all(requests);
  expect(authApi.defaults.adapter).toHaveBeenCalledTimes(1);
  expect(api.defaults.adapter).toHaveBeenCalledTimes(2);
});

test('refresh bị từ chối trước request: xoá phiên và không gửi token hết hạn (BR-08)', async () => {
  localStorage.setItem('token', expiredJwt());
  authApi.defaults.adapter = jest.fn((config) => denied(config));
  api.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config)));
  await expect(api.get('/public/events/open')).rejects.toMatchObject({ response: { status: 401 } });
  expect(api.defaults.adapter).not.toHaveBeenCalled();
  expect(localStorage.getItem('token')).toBeNull();
});

test('ảnh upload dùng origin backend; URL tuyệt đối và ảnh trống xử lý đúng (BR-10)', () => {
  expect(assetUrl('/uploads/cover.png')).toBe('http://localhost:5000/uploads/cover.png');
  expect(assetUrl('https://example.com/cover.png')).toBe('https://example.com/cover.png');
  expect(assetUrl(null)).toBeNull();
});

test('danh mục công khai không phải chờ refresh phiên đã hết hạn (BR-17)', async () => {
  localStorage.setItem('token', expiredJwt());
  authApi.defaults.adapter = jest.fn((config) => denied(config));
  api.defaults.adapter = jest.fn((config) => Promise.resolve(ok(config, [])));
  expect((await api.get('/public/categories')).data).toEqual([]);
  expect(authApi.defaults.adapter).not.toHaveBeenCalled();
});
