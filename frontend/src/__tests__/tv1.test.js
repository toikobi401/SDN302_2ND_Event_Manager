// Kiểm tra mockup các trang của TV1 render được và đúng vài quy tắc chính.
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../AuthContext';
import ProtectedRoute from '../components/ProtectedRoute';
import AdminUsers from '../pages/AdminUsers';
import EventDetail from '../pages/EventDetail';
import Login from '../pages/Login';
import OpenEvents from '../pages/OpenEvents';
import Profile from '../pages/Profile';
import Register from '../pages/Register';

jest.mock('../AuthContext', () => require('../testing/fakeAuth'));
jest.mock('../api', () => require('../testing/fakeApi'));

beforeEach(() => { jest.useFakeTimers('modern'); jest.setSystemTime(new Date('2026-12-14T10:00:00+07:00')); });
afterEach(() => { jest.runOnlyPendingTimers(); jest.useRealTimers(); });

const renderAt = (path, routePath, el, userId) => {
  localStorage.clear();
  if (userId) localStorage.setItem('mockUserId', userId);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path={routePath} element={el} />
          <Route path="/events" element={<div>TRANG SỰ KIỆN</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
};

test('Đăng nhập bằng tài khoản demo rồi về /events', async () => {
  renderAt('/login', '/login', <Login />);
  fireEvent.click(screen.getByRole('button', { name: /an@example.com/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  expect(await screen.findByText('TRANG SỰ KIỆN')).toBeInTheDocument();
});

test('Đăng nhập tài khoản bị khoá báo lỗi', async () => {
  renderAt('/login', '/login', <Login />);
  fireEvent.click(screen.getByRole('button', { name: /dung@example.com/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
  expect(await screen.findByText('Tài khoản đã bị khoá')).toBeInTheDocument();
});

test('Trang tạo tài khoản render', () => {
  renderAt('/register', '/register', <Register />);
  expect(screen.getByRole('heading', { name: 'Tạo tài khoản' })).toBeInTheDocument();
});

test('Hồ sơ của Chi hiện ngày tham gia 01/10/2026', async () => {
  renderAt('/profile', '/profile', <ProtectedRoute><Profile /></ProtectedRoute>, 'u4');
  expect(await screen.findByText('01/10/2026')).toBeInTheDocument();
  expect(screen.getByDisplayValue('chi@example.com')).toHaveAttribute('readonly');
});

test('Admin: Hà còn 25 ngày mới xoá được, Dũng xoá được (BR-43)', async () => {
  renderAt('/admin/users', '/admin/users', <ProtectedRoute adminOnly><AdminUsers /></ProtectedRoute>, 'u1');
  expect(await screen.findByRole('button', { name: /còn 25 ngày/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Xoá' })).toBeEnabled();
});

test('Đang mở đăng ký: 3 sự kiện, An thấy nhãn Bạn tổ chức', async () => {
  renderAt('/open', '/open', <OpenEvents />, 'u2');
  expect(await screen.findByText('Hội thảo AI trong giáo dục')).toBeInTheDocument();
  expect(screen.getAllByRole('article')).toHaveLength(3);
  expect(screen.getByText('Bạn tổ chức')).toBeInTheDocument();
});

test('Chi tiết e5, Chi đã đăng ký: thấy hướng dẫn, chưa thấy mật khẩu (BR-49)', async () => {
  renderAt('/events/e5', '/events/:id', <EventDetail />, 'u4');
  expect(await screen.findByText(/Vào trước 5 phút/)).toBeInTheDocument();
  expect(screen.queryByText(/TT2612/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Huỷ đăng ký' })).toBeInTheDocument();
});

test('Chi tiết e5, khách: nút Đăng nhập để đăng ký', async () => {
  renderAt('/events/e5', '/events/:id', <EventDetail />);
  expect(await screen.findByRole('button', { name: 'Đăng nhập để đăng ký' })).toBeInTheDocument();
});

test('Chi tiết sự kiện không tồn tại', async () => {
  renderAt('/events/khong-co', '/events/:id', <EventDetail />);
  expect(await screen.findByText('Không tìm thấy sự kiện')).toBeInTheDocument();
});
