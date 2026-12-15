// Khung app: menu theo vai trò, route công khai cho khách, route admin chặn user thường.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './AuthContext';

jest.mock('./AuthContext', () => require('./testing/fakeAuth'));
jest.mock('./api', () => require('./testing/fakeApi'));

const renderApp = (path, userId) => {
  localStorage.clear();
  if (userId) localStorage.setItem('mockUserId', userId);
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
};

test('khách xem được trang Đang mở đăng ký và thấy nút Đăng nhập', async () => {
  renderApp('/open');
  expect(await screen.findByRole('heading', { name: 'Sự kiện đang mở đăng ký' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
});

test('khách mở trang cần đăng nhập thì về /login', async () => {
  renderApp('/my-schedule');
  expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeInTheDocument();
});

test('admin có menu quản lý; user thường vào /admin/users bị đưa về /events', async () => {
  const { unmount } = renderApp('/admin/users', 'u1');
  expect(await screen.findByRole('link', { name: 'Quản lý sự kiện' })).toBeInTheDocument();
  unmount();
  renderApp('/admin/users', 'u2');
  expect(await screen.findByRole('heading', { name: 'Sự kiện' })).toBeInTheDocument();
});
