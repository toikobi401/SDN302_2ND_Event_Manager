// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { Button, Container, Nav, Navbar } from 'react-bootstrap';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { mockNow } from '../mocks/api';

const USER = [['/events', 'Sự kiện'], ['/open', 'Đang mở đăng ký'], ['/my-schedule', 'Lịch của tôi'], ['/my-registrations', 'Đã đăng ký']];
const ADMIN = [['/events', 'Sự kiện'], ['/open', 'Đang mở đăng ký'], ['/admin/events', 'Quản lý sự kiện'], ['/admin/users', 'Quản lý tài khoản']];
const GUEST = [['/events', 'Sự kiện'], ['/open', 'Đang mở đăng ký']];
export const initials = (name = '') => name.trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();

export default function AppNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const today = mockNow(); // TODO(TV1): dùng new Date() khi bỏ mock
  const items = !user ? GUEST : user.role === 'admin' ? ADMIN : USER;
  return (
    <Navbar expand="md" className="app-nav py-0">
      <Container style={{ maxWidth: 1120 }}>
        <Navbar.Brand as={Link} to="/events" className="d-flex align-items-center gap-2 fw-bold" style={{ fontSize: 16 }}>
          <span className="stamp">{String(today.getDate()).padStart(2, '0')}.{String(today.getMonth() + 1).padStart(2, '0')}</span>Event Manager
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="main-nav" />
        <Navbar.Collapse id="main-nav">
          <Nav className="me-auto ms-md-4">
            {items.map(([to, label]) => <Nav.Link key={to} as={NavLink} to={to} end={to === '/events'}>{label}</Nav.Link>)}
          </Nav>
          {user ? (
            <div className="d-flex align-items-center gap-3 py-2">
              <Link to="/profile" className="d-flex align-items-center gap-2 text-decoration-none" title="Hồ sơ cá nhân">
                <span className="avatar">{initials(user.name)}</span><span className="fw-semibold" style={{ fontSize: 14 }}>{user.name}</span>
              </Link>
              <Button size="sm" variant="outline-dark" onClick={async () => { await logout(); navigate('/login'); }}>Đăng xuất</Button>
            </div>
          ) : (
            <div className="d-flex gap-2 py-2">
              <Button size="sm" variant="outline-dark" as={Link} to="/login">Đăng nhập</Button>
              <Button size="sm" variant="primary" as={Link} to="/register">Tạo tài khoản</Button>
            </div>
          )}
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
