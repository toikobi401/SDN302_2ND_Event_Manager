// Kiểm tra mockup các trang của TV3 trên dữ liệu mock (mốc 14/12/2026 10:00).
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../AuthContext';
import Events from '../pages/Events';
import MySchedule from '../pages/MySchedule';
import EventRegister from '../pages/EventRegister';
import MyRegistrations from '../pages/MyRegistrations';
import Participants from '../pages/Participants';

jest.mock('../AuthContext', () => require('../testing/fakeAuth'));
jest.mock('../api', () => require('../testing/fakeApi'));

// Các trang dùng giờ thật; cố định ở mốc của dữ liệu mẫu để test không phụ thuộc ngày chạy.
beforeEach(() => { jest.useFakeTimers('modern'); jest.setSystemTime(new Date('2026-12-14T10:00:00+07:00')); });
afterEach(() => { jest.runOnlyPendingTimers(); jest.useRealTimers(); });

const renderAt = (path, routePath, el, userId) => {
  localStorage.clear();
  localStorage.setItem('mockUserId', userId);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider><Routes><Route path={routePath} element={el} /></Routes></AuthProvider>
    </MemoryRouter>
  );
};

test('Sự kiện (An): 7 sự kiện, Tổng kết học kỳ có nút tắt ghi giờ mở; chuyển sang Lịch không lỗi', async () => {
  renderAt('/events', '/events', <Events />, 'u2');
  expect(await screen.findByText('Tổng kết học kỳ')).toBeInTheDocument();
  expect(screen.getAllByRole('article')).toHaveLength(7);
  expect(screen.getByRole('button', { name: /Mở đăng ký lúc 08:00 20\/12/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Lịch' }));
  expect(await screen.findByText(/Tháng 12/)).toBeInTheDocument();
});

test('Lịch của tôi (Bình): chỉ sự kiện Bình tổ chức hoặc đã đăng ký', async () => {
  renderAt('/my-schedule', '/my-schedule', <MySchedule />, 'u3');
  expect(await screen.findByText('Giải chạy bộ gây quỹ')).toBeInTheDocument();
  expect(screen.getAllByRole('article')).toHaveLength(4);
  expect(screen.queryByText('Workshop ReactJS cơ bản')).not.toBeInTheDocument();
});

test('Đăng ký tham gia (Chi, đã đăng ký e5): chế độ sửa thông tin', async () => {
  renderAt('/events/e5/register', '/events/:id/register', <EventRegister />, 'u4');
  expect(await screen.findByRole('heading', { name: 'Sửa thông tin đăng ký' })).toBeInTheDocument();
  expect(screen.getByDisplayValue('0901234567')).toBeInTheDocument();
});

test('Đã đăng ký (Chi): 5 dòng, Giải chạy bộ đã đóng nên không sửa được (BR-34)', async () => {
  renderAt('/my-registrations', '/my-registrations', <MyRegistrations />, 'u4');
  await screen.findByText('Giải chạy bộ gây quỹ');
  const rows = screen.getAllByRole('row').slice(1);
  expect(rows).toHaveLength(5);
  const row = rows.find((r) => within(r).queryByText('Giải chạy bộ gây quỹ'));
  expect(within(row).getByRole('button', { name: /Sửa thông tin/ })).toBeDisabled();
});

test('Người tham gia: người tạo thấy Dũng trước Chi; người khác bị từ chối (BR-37)', async () => {
  const { unmount } = renderAt('/events/e3/participants', '/events/:id/participants', <Participants />, 'u2');
  await screen.findByText('Phạm Quốc Dũng');
  const names = screen.getAllByRole('row').slice(1).map((r) => (within(r).queryByText('Phạm Quốc Dũng') ? 'Dũng' : within(r).queryByText('Lê Minh Chi') ? 'Chi' : '?'));
  expect(names).toEqual(['Dũng', 'Chi']);
  unmount();
  renderAt('/events/e3/participants', '/events/:id/participants', <Participants />, 'u3');
  expect(await screen.findByText('Bạn không có quyền xem trang này')).toBeInTheDocument();
});
