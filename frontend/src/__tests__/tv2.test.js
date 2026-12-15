// Kiểm tra nhanh 2 trang TV2 trên dữ liệu mock (mốc 14/12/2026 10:00).
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../AuthContext';
import EventForm from '../pages/EventForm';
import AdminEvents from '../pages/AdminEvents';

jest.mock('../AuthContext', () => require('../testing/fakeAuth'));
jest.mock('../api', () => require('../testing/fakeApi'));

function renderAt(path, userId) {
  localStorage.setItem('mockUserId', userId);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/events/new" element={<EventForm />} />
          <Route path="/events/:id/edit" element={<EventForm />} />
          <Route path="/admin/events" element={<AdminEvents />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

beforeEach(() => { jest.useFakeTimers('modern'); jest.setSystemTime(new Date('2026-12-14T10:00:00+07:00')); });
afterEach(() => { localStorage.clear(); jest.useRealTimers(); });

test('tạo sự kiện: form trống, Mở đăng ký điền sẵn lúc hiện tại', async () => {
  renderAt('/events/new', 'u3');
  expect(await screen.findByRole('heading', { name: 'Tạo sự kiện' })).toBeInTheDocument();
  expect(screen.getByLabelText(/^Tên sự kiện/)).toHaveValue('');
  expect(screen.getByLabelText(/^Mở đăng ký/)).not.toHaveValue('');
  expect(screen.getByLabelText(/^Mở đăng ký/)).toBeEnabled();
});

test('sửa sự kiện đã đóng đăng ký: khoá Mở đăng ký (BR-21), tắt nút Đóng đăng ký ngay (BR-23)', async () => {
  renderAt('/events/e4/edit', 'u3');
  expect(await screen.findByRole('heading', { name: 'Sửa sự kiện' })).toBeInTheDocument();
  expect(screen.getByLabelText(/^Tên sự kiện/)).toHaveValue('Giải chạy bộ gây quỹ');
  expect(screen.getByLabelText(/^Mở đăng ký/)).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Đóng đăng ký ngay' })).toBeDisabled();
});

test('người khác sửa sự kiện → không có quyền (BR-12)', async () => {
  renderAt('/events/e2/edit', 'u4');
  expect(await screen.findByText(/không có quyền sửa sự kiện này/i)).toBeInTheDocument();
});

test('admin: tab Sắp tới có 6 sự kiện', async () => {
  renderAt('/admin/events', 'u1');
  const table = await screen.findByRole('table');
  expect(await within(table).findByText('Tổng kết học kỳ')).toBeInTheDocument();
  expect(within(table).getAllByRole('row')).toHaveLength(1 + 6);
  expect(within(table).queryByText('Họp CLB Lập trình')).not.toBeInTheDocument();
});
