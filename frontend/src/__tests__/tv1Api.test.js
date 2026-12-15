// Chủ sở hữu: TV1 — kiểm tra ba trang gọi đúng API, xử lý lỗi/race và BR-16…49.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import api from '../api';
import { CategoriesProvider } from '../CategoriesContext';
import ProtectedRoute from '../components/ProtectedRoute';
import AdminUsers from '../pages/AdminUsers';
import OpenEvents from '../pages/OpenEvents';
import EventDetail from '../pages/EventDetail';
import EventRegister from '../pages/EventRegister';

let mockAuth;
jest.mock('../AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('../api', () => ({
  __esModule: true,
  default: { get: jest.fn(), patch: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
  errMsg: (err) => err.response?.data?.message || 'Có lỗi xảy ra',
  assetUrl: (value) => value ? new URL(value, 'http://localhost:5000/api').href : null,
}));

const ADMIN = { _id: '000000000000000000000001', name: 'Admin', role: 'admin' };
const USER = { _id: '000000000000000000000002', name: 'Lâm', role: 'user' };
const EVENT_ID = '000000000000000000000003';
const CATEGORIES = [{ name: 'Workshop', color: '#123456' }, { name: 'Khác', color: '#654321' }];
const DAY = 864e5;
const failure = (message, status = 400) => ({ response: { status, data: { message } } });
const deferred = () => { let resolve; const promise = new Promise((done) => { resolve = done; }); return { promise, resolve }; };
const event = (changes = {}) => ({
  _id: EVENT_ID, title: 'Sự kiện API thật', category: 'Workshop', description: 'Mô tả từ server',
  mode: 'offline', location: 'Phòng API', capacity: 10, registeredCount: 2, isRegistered: false,
  createdBy: { _id: '000000000000000000000004', name: 'Người tổ chức' }, status: 'open', coverUrl: null,
  regOpenAt: new Date(Date.now() - DAY).toISOString(), regCloseAt: new Date(Date.now() + DAY).toISOString(),
  startTime: new Date(Date.now() + 2 * DAY).toISOString(), endTime: new Date(Date.now() + 3 * DAY).toISOString(), ...changes,
});
const account = (changes = {}) => ({ ...USER, email: 'lam@example.com', lockedAt: null, ...changes });

function getWith(handler) {
  api.get.mockImplementation((url, options) => url === '/public/categories'
    ? Promise.resolve({ data: CATEGORIES }) : handler(url, options));
}

function Destination() {
  const location = useLocation();
  return <div>{location.pathname} {location.state?.from}</div>;
}

function tree(path, page, route = path) {
  return <MemoryRouter initialEntries={[path]}><CategoriesProvider><Routes>
    <Route path={route} element={page} />
    <Route path="/login" element={<Destination />} />
    <Route path="/events" element={<div>TRANG SỰ KIỆN</div>} />
    <Route path="/events/:id/register" element={<EventRegister />} />
  </Routes></CategoriesProvider></MemoryRouter>;
}
const renderDetail = () => render(tree(`/events/${EVENT_ID}`, <EventDetail />, '/events/:id'));

beforeEach(() => {
  jest.resetAllMocks();
  mockAuth = { user: null, loading: false };
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test('quản lý tài khoản đọc API; admin được bảo vệ và mốc xoá tính đủ 30 ngày (BR-30, BR-45)', async () => {
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now);
  mockAuth.user = ADMIN;
  getWith(() => Promise.resolve({ data: [
    account({ ...ADMIN, email: 'admin@example.com' }),
    account({ name: 'Thiếu 1 ms', lockedAt: new Date(now - 30 * DAY + 1).toISOString() }),
    account({ _id: 'old-user', name: 'Đúng 30 ngày', lockedAt: new Date(now - 30 * DAY).toISOString() }),
  ] }));
  render(tree('/admin/users', <AdminUsers />));
  const table = await screen.findByRole('table');
  expect(api.get).toHaveBeenCalledWith('/users');
  expect(within(screen.getByText('admin@example.com').closest('tr')).queryByRole('button')).toBeNull();
  expect(within(screen.getByText('Thiếu 1 ms').closest('tr')).getByRole('button', { name: /còn 1 ngày/ })).toBeDisabled();
  expect(within(screen.getByText('Đúng 30 ngày').closest('tr')).getByRole('button', { name: 'Xoá' })).toBeEnabled();
  expect(within(table).getAllByRole('row')).toHaveLength(4);
});

test('khoá/mở khoá gọi PATCH đúng URL, chặn bấm lặp và tải lại danh sách (BR-42)', async () => {
  let row = account();
  const gate = deferred();
  getWith(() => Promise.resolve({ data: [row] }));
  api.patch.mockImplementationOnce(() => gate.promise).mockImplementationOnce(() => {
    row = account(); return Promise.resolve({ data: row });
  });
  render(tree('/admin/users', <AdminUsers />));
  const button = await screen.findByRole('button', { name: 'Khoá' });
  fireEvent.click(button); fireEvent.click(button);
  expect(button).toBeDisabled();
  expect(api.patch).toHaveBeenCalledTimes(1);
  expect(api.patch).toHaveBeenCalledWith(`/users/${USER._id}/lock`);
  row = account({ lockedAt: new Date().toISOString() });
  await act(async () => gate.resolve({ data: row }));
  fireEvent.click(await screen.findByRole('button', { name: 'Mở khoá' }));
  expect(await screen.findByRole('button', { name: 'Khoá' })).toBeEnabled();
  expect(api.patch).toHaveBeenLastCalledWith(`/users/${USER._id}/unlock`);
});

test('xoá chỉ gửi DELETE sau xác nhận; lỗi server giữ hộp thoại và tài khoản (BR-43, BR-48)', async () => {
  const row = account({ lockedAt: new Date(Date.now() - 31 * DAY).toISOString() });
  getWith(() => Promise.resolve({ data: [row] }));
  api.delete.mockRejectedValue(failure('Chỉ xoá được tài khoản đã khoá từ 30 ngày'));
  render(tree('/admin/users', <AdminUsers />));
  fireEvent.click(await screen.findByRole('button', { name: 'Xoá' }));
  expect(api.delete).not.toHaveBeenCalled();
  let dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Không' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Xoá' }));
  dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Xoá tài khoản' }));
  expect(await within(dialog).findByText('Chỉ xoá được tài khoản đã khoá từ 30 ngày')).toBeInTheDocument();
  expect(api.delete).toHaveBeenCalledWith(`/users/${USER._id}`);
  expect(screen.getByText(USER.name)).toBeInTheDocument();
});

test('xoá thành công tải lại danh sách; tài khoản biến mất (BR-44)', async () => {
  let rows = [account({ lockedAt: new Date(Date.now() - 31 * DAY).toISOString() })];
  getWith(() => Promise.resolve({ data: rows }));
  api.delete.mockImplementation(() => { rows = []; return Promise.resolve({ data: { message: 'Đã xoá tài khoản' } }); });
  render(tree('/admin/users', <AdminUsers />));
  fireEvent.click(await screen.findByRole('button', { name: 'Xoá' }));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xoá tài khoản' }));
  expect(await screen.findByText('Chưa có tài khoản nào.')).toBeInTheDocument();
  expect(screen.queryByText('lam@example.com')).toBeNull();
});

test('lỗi tải tài khoản hiển thị message, kết thúc spinner và cho thử lại', async () => {
  let failed = true;
  getWith(() => failed ? Promise.reject(failure('Không có quyền', 403)) : Promise.resolve({ data: [] }));
  render(tree('/admin/users', <AdminUsers />));
  expect(await screen.findByText('Không có quyền')).toBeInTheDocument();
  expect(screen.queryByRole('status')).toBeNull();
  failed = false;
  fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
  expect(await screen.findByText('Chưa có tài khoản nào.')).toBeInTheDocument();
});

test('user thường bị ProtectedRoute chặn trước GET /users (BR-47)', async () => {
  mockAuth.user = USER;
  getWith(() => Promise.reject(new Error('Không được gọi')));
  render(tree('/admin/users', <ProtectedRoute adminOnly><AdminUsers /></ProtectedRoute>));
  expect(await screen.findByText('TRANG SỰ KIỆN')).toBeInTheDocument();
  expect(api.get).not.toHaveBeenCalledWith('/users');
});

test('danh mục tải một lần, màu từ API và ảnh dùng origin backend (BR-10, BR-17)', async () => {
  getWith(() => Promise.resolve({ data: [event({ coverUrl: '/uploads/real-cover.png' })] }));
  const view = render(tree('/open', <OpenEvents />));
  await screen.findByRole('option', { name: 'Workshop' });
  await screen.findByText('Sự kiện API thật');
  expect(api.get.mock.calls.filter(([url]) => url === '/public/categories')).toHaveLength(1);
  expect(view.container.querySelector('.swatch')).toHaveStyle({ background: '#123456' });
  expect(view.container.querySelector('.cover').style.backgroundImage).toContain('http://localhost:5000/uploads/real-cover.png');
});

test('bộ lọc gửi params đúng API, kết quả cũ trả muộn không ghi đè bộ lọc mới (BR-39)', async () => {
  const old = deferred();
  getWith((url, cfg) => cfg.params.q === 'React' ? old.promise : Promise.resolve({ data: cfg.params.q === 'Node' ? [event({ title: 'Node mới' })] : [] }));
  render(tree('/open', <OpenEvents />));
  await screen.findByRole('option', { name: 'Workshop' });
  fireEvent.change(screen.getByLabelText('Tìm sự kiện'), { target: { value: 'React' } });
  fireEvent.change(screen.getByLabelText('Tìm sự kiện'), { target: { value: 'Node' } });
  expect(await screen.findByText('Node mới')).toBeInTheDocument();
  await act(async () => old.resolve({ data: [event({ title: 'React cũ' })] }));
  expect(screen.queryByText('React cũ')).toBeNull();
  fireEvent.change(screen.getByLabelText('Danh mục'), { target: { value: 'Workshop' } });
  fireEvent.change(screen.getByLabelText('Hình thức'), { target: { value: 'online' } });
  await waitFor(() => expect(api.get).toHaveBeenCalledWith('/public/events/open', { params: { q: 'Node', category: 'Workshop', mode: 'online' } }));
});

test('danh sách rỗng hoặc lỗi không giữ spinner chạy mãi', async () => {
  getWith(() => Promise.resolve({ data: [] }));
  const view = render(tree('/open', <OpenEvents />));
  expect(await screen.findByText('Không có sự kiện nào khớp bộ lọc.')).toBeInTheDocument();
  view.unmount();
  getWith(() => Promise.reject(failure('Không tải được sự kiện', 500)));
  render(tree('/open', <OpenEvents />));
  expect(await screen.findByText('Không tải được sự kiện')).toBeInTheDocument();
  expect(screen.queryByRole('status')).toBeNull();
});

test('lỗi danh mục được báo rõ, danh sách sự kiện vẫn hiển thị dữ liệu server', async () => {
  api.get.mockImplementation((url) => url === '/public/categories'
    ? Promise.reject(failure('Không tải được danh mục', 500)) : Promise.resolve({ data: [event()] }));
  render(tree('/open', <OpenEvents />));
  expect(await screen.findByText('Không tải được danh mục')).toBeInTheDocument();
  expect(await screen.findByText('Sự kiện API thật')).toBeInTheDocument();
});

test('khách bấm Đăng ký từ danh sách: tới login và giữ đường dẫn về chi tiết (BR-02)', async () => {
  getWith(() => Promise.resolve({ data: [event()] }));
  render(tree('/open', <OpenEvents />));
  fireEvent.click(await screen.findByRole('button', { name: 'Đăng ký' }));
  expect(await screen.findByText(`/login /events/${EVENT_ID}`)).toBeInTheDocument();
});

test('luồng id thật: danh sách -> form đăng ký chưa có lượt đăng ký -> POST API TV3', async () => {
  mockAuth.user = USER;
  let registered = false;
  getWith((url) => Promise.resolve({ data: url === '/public/events/open' ? [event()]
    : url === '/registrations/mine' ? (registered ? [{ event: event({ isRegistered: true }), registration: { phone: '0912345678', note: '' } }] : []) : event() }));
  api.post.mockImplementation(() => { registered = true; return Promise.resolve({ data: {} }); });
  render(tree('/open', <OpenEvents />));
  fireEvent.click(await screen.findByRole('button', { name: 'Đăng ký' }));
  expect(await screen.findByLabelText(/Số điện thoại/)).toBeInTheDocument();
  expect(api.get).toHaveBeenCalledWith(`/public/events/${EVENT_ID}`);
  fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: '0912345678' } });
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận đăng ký' }));
  await waitFor(() => expect(api.post).toHaveBeenCalledWith(`/events/${EVENT_ID}/register`, { phone: '0912345678', note: '' }));
});

test.each([[404, 'Không tìm thấy sự kiện'], [500, 'Lỗi backend']])('chi tiết HTTP %i hiển thị lỗi, không spinner vô hạn', async (status, text) => {
  getWith(() => Promise.reject(failure('Lỗi backend', status)));
  renderDetail();
  expect(await screen.findByText(text)).toBeInTheDocument();
  expect(screen.queryByRole('status')).toBeNull();
});

test('chi tiết hiển thị đúng dữ liệu backend đã lọc và link đăng nhập quay lại (BR-16, BR-49)', async () => {
  getWith(() => Promise.resolve({ data: event({ mode: 'online', online: { platform: 'Zoom' } }) }));
  renderDetail();
  expect(await screen.findByText('Mô tả từ server')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Vào phòng họp' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập để đăng ký' }));
  expect(await screen.findByText(`/login /events/${EVENT_ID}`)).toBeInTheDocument();
});

test('huỷ đăng ký xác nhận rồi DELETE và tải lại chi tiết (BR-35, BR-48)', async () => {
  mockAuth.user = USER;
  let registered = true;
  getWith(() => Promise.resolve({ data: event({ isRegistered: registered }) }));
  api.delete.mockImplementation(() => { registered = false; return Promise.resolve({ data: {} }); });
  renderDetail();
  fireEvent.click(await screen.findByRole('button', { name: 'Huỷ đăng ký' }));
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Huỷ đăng ký' }));
  expect(await screen.findByRole('button', { name: 'Đăng ký tham gia' })).toBeInTheDocument();
  expect(api.delete).toHaveBeenCalledWith(`/events/${EVENT_ID}/register`);
});

test('đổi người xem ẩn ngay mật khẩu cũ, không nhận response của người xem trước (BR-16)', async () => {
  mockAuth.user = ADMIN;
  const guest = deferred();
  let asGuest = false;
  getWith(() => asGuest ? guest.promise : Promise.resolve({ data: event({ mode: 'online', online: { platform: 'Zoom', password: 'SECRET', link: 'https://zoom.us/j/1' } }) }));
  const page = tree(`/events/${EVENT_ID}`, <EventDetail />, '/events/:id');
  const view = render(page);
  expect(await screen.findByText('SECRET')).toBeInTheDocument();
  asGuest = true; mockAuth.user = null;
  view.rerender(tree(`/events/${EVENT_ID}`, <EventDetail />, '/events/:id'));
  expect(screen.queryByText('SECRET')).toBeNull();
  await act(async () => guest.resolve({ data: event({ mode: 'online', online: { platform: 'Zoom' } }) }));
  expect(await screen.findByRole('button', { name: 'Đăng nhập để đăng ký' })).toBeInTheDocument();
  expect(screen.queryByText('SECRET')).toBeNull();
});

test('tới giờ bắt đầu/kết thúc tự tải lại; link và mật khẩu chỉ hiện từ response server mới (BR-49)', async () => {
  jest.useFakeTimers('modern');
  const now = Date.now();
  mockAuth.user = USER;
  const base = event({ mode: 'online', isRegistered: true, regCloseAt: new Date(now + 1000).toISOString(), startTime: new Date(now + 1000).toISOString(), endTime: new Date(now + 2000).toISOString() });
  getWith(() => Promise.resolve({ data: {
    ...base, status: Date.now() < now + 1000 ? 'open' : Date.now() < now + 2000 ? 'ongoing' : 'ended',
    online: Date.now() >= now + 1000 && Date.now() < now + 2000 ? { platform: 'Zoom', guide: 'Hướng dẫn', password: 'LIVE-PASSWORD', link: 'https://zoom.us/j/1' } : { platform: 'Zoom', guide: 'Hướng dẫn' },
  } }));
  const view = renderDetail();
  await screen.findByText('Hướng dẫn', { selector: 'span:not(.text-ink-2)' });
  expect(screen.queryByText('LIVE-PASSWORD')).toBeNull();
  await act(async () => jest.advanceTimersByTime(1050));
  expect(await screen.findByText('LIVE-PASSWORD')).toBeInTheDocument();
  await act(async () => jest.advanceTimersByTime(1000));
  await waitFor(() => expect(screen.queryByText('LIVE-PASSWORD')).toBeNull());
  expect(api.get.mock.calls.filter(([url]) => url === `/public/events/${EVENT_ID}`)).toHaveLength(3);
  view.unmount();
});

test('đóng đăng ký thì tắt sửa thông tin, vẫn huỷ được trước khi bắt đầu (BR-34, BR-35)', async () => {
  mockAuth.user = USER;
  getWith(() => Promise.resolve({ data: event({ isRegistered: true, status: 'closed' }) }));
  renderDetail();
  expect(await screen.findByRole('button', { name: 'Sửa thông tin' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('button', { name: 'Huỷ đăng ký' })).toBeEnabled();
});
