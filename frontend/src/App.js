// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { Container } from 'react-bootstrap';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { CategoriesProvider } from './CategoriesContext';
import AppNav from './components/AppNav';
import { syncMockUser } from './mocks/api';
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
  // TODO(cả nhóm): bỏ dòng này cùng src/mocks khi mọi trang gọi API thật. Gán trong lúc render để effect của trang con thấy ngay.
  syncMockUser(useAuth().user);
  return (
    <CategoriesProvider>
      <AppNav />
      <Container as="main" style={{ maxWidth: 1120 }} className="py-4 pb-5">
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
    </CategoriesProvider>
  );
}
