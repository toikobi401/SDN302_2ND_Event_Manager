// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { Navigate } from 'react-router-dom';
import { Spinner } from 'react-bootstrap';
import { useAuth } from '../AuthContext';

export default function ProtectedRoute({ adminOnly = false, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner animation="border" />;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/events" replace />;
  return children;
}
