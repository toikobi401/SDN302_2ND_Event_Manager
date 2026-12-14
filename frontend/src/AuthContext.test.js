// Chủ sở hữu: TV1 — BR-08: khôi phục phiên và cập nhật trạng thái đăng nhập.
import { act, render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';
import api, { authenticateSession, clearSession, logoutSession, refreshSession } from './api';

jest.mock('./api', () => ({
  __esModule: true,
  default: { get: jest.fn() },
  authenticateSession: jest.fn(), refreshSession: jest.fn(), logoutSession: jest.fn(),
  clearSession: jest.fn(),
}));

let context;
function Consumer() {
  context = useAuth();
  return <span>{context.loading ? 'Đang tải' : context.user?.name || 'Khách'}</span>;
}

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  clearSession.mockImplementation(() => {
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('auth:expired'));
  });
});

test('tải lại trang có cookie: refresh phục hồi user khi không có access token', async () => {
  refreshSession.mockResolvedValue({ token: 'fresh', user: { name: 'Lâm' } });
  render(<AuthProvider><Consumer /></AuthProvider>);
  expect(await screen.findByText('Lâm')).toBeInTheDocument();
  expect(refreshSession).toHaveBeenCalledTimes(1);
});

test('có access token: đọc me và giữ user; mất quyền thì cập nhật thành khách', async () => {
  localStorage.setItem('token', 'access');
  api.get.mockResolvedValue({ data: { name: 'Lâm' } });
  render(<AuthProvider><Consumer /></AuthProvider>);
  await screen.findByText('Lâm');
  expect(api.get).toHaveBeenCalledWith('/auth/me');
  act(() => window.dispatchEvent(new Event('auth:expired')));
  expect(screen.getByText('Khách')).toBeInTheDocument();
});

test('cookie hết hạn: kết thúc loading và trở thành khách', async () => {
  refreshSession.mockRejectedValue({ response: { status: 401 } });
  render(<AuthProvider><Consumer /></AuthProvider>);
  expect(await screen.findByText('Khách')).toBeInTheDocument();
  expect(clearSession).toHaveBeenCalled();
});

test('login cập nhật user; logout gọi server và xoá trạng thái user', async () => {
  refreshSession.mockRejectedValue({ response: { status: 401 } });
  authenticateSession.mockResolvedValue({ token: 'fresh', user: { name: 'Lâm' } });
  logoutSession.mockResolvedValue({});
  render(<AuthProvider><Consumer /></AuthProvider>);
  await screen.findByText('Khách');
  await act(async () => { await context.login('lam@example.com', '123456'); });
  expect(screen.getByText('Lâm')).toBeInTheDocument();
  expect(authenticateSession).toHaveBeenCalledWith('/auth/login', { email: 'lam@example.com', password: '123456' });
  await act(async () => { await context.logout(); });
  await waitFor(() => expect(screen.getByText('Khách')).toBeInTheDocument());
  expect(logoutSession).toHaveBeenCalledTimes(1);
});

test('bootstrap cũ thất bại sau khi login thành công không xoá user mới', async () => {
  localStorage.setItem('token', 'old-access');
  let rejectBootstrap;
  api.get.mockReturnValue(new Promise((resolve, reject) => { rejectBootstrap = reject; }));
  authenticateSession.mockResolvedValue({ token: 'new-access', user: { name: 'Người mới' } });
  render(<AuthProvider><Consumer /></AuthProvider>);
  await act(async () => { await context.login('new@example.com', '123456'); });
  await act(async () => { rejectBootstrap({ response: { status: 401 } }); });
  expect(await screen.findByText('Người mới')).toBeInTheDocument();
  expect(clearSession).not.toHaveBeenCalled();
});
