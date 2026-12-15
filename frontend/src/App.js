import { Container, Nav, Navbar, Button } from 'react-bootstrap';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import Events from './pages/Events';
import MySchedule from './pages/MySchedule';
import AdminUsers from './pages/AdminUsers';
import OpenEvents from './pages/OpenEvents';
import EventDetail from './pages/EventDetail';
import Profile from './pages/Profile';
import EventForm from './pages/EventForm';
import AdminEvents from './pages/AdminEvents';
import EventRegister from './pages/EventRegister';
import MyRegistrations from './pages/MyRegistrations';
import Participants from './pages/Participants';

export default function App() {
  const { user, logout } = useAuth();
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');

  return (
    <>
      <Navbar expand="md" className="app-navbar">
        <Container>
          <Navbar.Brand as={Link} to="/events" aria-label="Event Manager">
            <span className="date-mark" aria-hidden="true">
              <span>{day}</span>
              <span>{month}</span>
            </span>
            <span>Event Manager</span>
          </Navbar.Brand>
          <Navbar.Toggle />
          <Navbar.Collapse>
            <Nav className="me-auto">
              <Nav.Link as={NavLink} to="/events">Sự kiện</Nav.Link>
              <Nav.Link as={NavLink} to="/my-schedule">Lịch của tôi</Nav.Link>
              {user?.role === 'admin' && (
                <Nav.Link as={NavLink} to="/admin/users">Quản lý tài khoản</Nav.Link>
              )}
            </Nav>
            {user ? (
              <Nav className="align-items-md-center gap-2">
                <Navbar.Text>{user.name}</Navbar.Text>
                <Button size="sm" variant="outline-light" onClick={logout}>Đăng xuất</Button>
              </Nav>
            ) : (
              <Nav>
                <Nav.Link as={NavLink} to="/login">Đăng nhập</Nav.Link>
                <Nav.Link as={NavLink} to="/register">Đăng ký</Nav.Link>
              </Nav>
            )}
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container className="app-container">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/events" element={<ProtectedRoute><Events /></ProtectedRoute>} />
          <Route path="/my-schedule" element={<ProtectedRoute><MySchedule /></ProtectedRoute>} />
          {/* Công khai (BR-02) */}
          <Route path="/open" element={<OpenEvents />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/events/new" element={<ProtectedRoute><EventForm /></ProtectedRoute>} />
          <Route path="/events/:id/edit" element={<ProtectedRoute><EventForm /></ProtectedRoute>} />
          <Route path="/events/:id/register" element={<ProtectedRoute><EventRegister /></ProtectedRoute>} />
          <Route path="/events/:id/participants" element={<ProtectedRoute><Participants /></ProtectedRoute>} />
          <Route path="/my-registrations" element={<ProtectedRoute><MyRegistrations /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/admin/events" element={<ProtectedRoute adminOnly><AdminEvents /></ProtectedRoute>} />
          <Route
            path="/admin/users"
            element={<ProtectedRoute adminOnly><AdminUsers /></ProtectedRoute>}
          />
          <Route path="*" element={<Navigate to="/events" replace />} />
        </Routes>
      </Container>
    </>
  );
}
