// Chủ sở hữu: TV1 (file dùng chung) — BR-08: tự refresh và thử lại request một lần.
import axios from 'axios';

const options = {
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
};
const api = axios.create(options);
// Client riêng để login/refresh/logout không bị interceptor gọi refresh lặp lại.
export const authApi = axios.create(options);
let refreshPromise = null;
let logoutPromise = null;
let loggingOut = false;
let sessionVersion = 0;

export const errMsg = (err) => err.response?.data?.message || 'Có lỗi xảy ra';

// BR-10: /uploads thuộc backend, khác origin của CRA khi chạy local.
export const assetUrl = (value) => value ? new URL(value, new URL(options.baseURL, window.location.origin)).href : null;

function accessExpiry(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return Number.isFinite(payload.exp) ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function clearSession() {
  sessionVersion += 1;
  localStorage.removeItem('token');
  window.dispatchEvent(new Event('auth:expired'));
}

export function refreshSession() {
  if (loggingOut) return Promise.reject(new Error('Phiên đăng nhập đang kết thúc'));
  if (!refreshPromise) {
    const version = sessionVersion;
    const request = authApi.post('/auth/refresh').then(({ data }) => {
      if (version !== sessionVersion) throw new Error('Phiên đăng nhập đã thay đổi');
      localStorage.setItem('token', data.token);
      return data;
    }).catch((err) => {
      if (version === sessionVersion && [401, 403].includes(err.response?.status)) clearSession();
      throw err;
    }).finally(() => {
      if (refreshPromise === request) refreshPromise = null;
    });
    refreshPromise = request;
  }
  return refreshPromise;
}

export async function authenticateSession(path, body) {
  if (logoutPromise) await logoutPromise;
  if (refreshPromise) await refreshPromise.catch(() => {});
  const { data } = await authApi.post(path, body);
  sessionVersion += 1;
  localStorage.setItem('token', data.token);
  return data;
}

export function logoutSession() {
  if (!logoutPromise) {
    loggingOut = true;
    // Chờ refresh đang chạy để logout thu hồi đúng cookie vừa được đổi.
    const request = Promise.resolve(refreshPromise).catch(() => {}).then(() => authApi.post('/auth/logout'))
      .finally(() => {
        clearSession();
        loggingOut = false;
        logoutPromise = null;
      });
    logoutPromise = request;
  }
  return logoutPromise;
}

api.interceptors.request.use(async (config) => {
  let token = localStorage.getItem('token');
  const expiry = token ? accessExpiry(token) : null;
  // BR-08: API optionalAuth trả 200 cho khách, nên refresh JWT đã hết hạn trước khi gửi.
  const publicCategories = /^\/?public\/categories(?:\?|$)/.test(config.url || '');
  if (!loggingOut && !publicCategories && expiry !== null && expiry <= Date.now()) {
    await refreshSession();
    token = localStorage.getItem('token');
  }
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use((response) => response, async (err) => {
  const original = err.config;
  const current = localStorage.getItem('token');
  const belongsToCurrentSession = original?.headers?.Authorization === (current ? `Bearer ${current}` : undefined);
  if (belongsToCurrentSession && err.response?.status === 403 && err.response.data?.message === 'Tài khoản đã bị khoá') clearSession();
  if (err.response?.status !== 401 || !original || loggingOut || /^\/?auth\/(login|register|refresh|logout)(?:\?|$)/.test(original.url)) {
    return Promise.reject(err);
  }
  if (original._retried) {
    if (belongsToCurrentSession) clearSession();
    return Promise.reject(err);
  }
  original._retried = true;
  // Một request cũ có thể trả 401 sau khi request khác đã refresh xong.
  const token = current && original.headers.Authorization !== `Bearer ${current}`
    ? current : (await refreshSession()).token;
  original.headers.Authorization = `Bearer ${token}`;
  return api(original);
});

export default api;
