// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { Spinner } from 'react-bootstrap';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';

// BR-02: chưa đăng nhập → /login rồi quay lại trang cũ; trang admin → chỉ admin
export default function ProtectedRoute({ adminOnly = false, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="py-5 text-center"><Spinner animation="border" role="status"><span className="visually-hidden">Đang tải…</span></Spinner></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/events" replace />;
  return children;
}
