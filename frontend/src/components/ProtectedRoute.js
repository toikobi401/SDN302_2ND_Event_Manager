// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
// TODO(TV1): loading → Spinner; chưa đăng nhập → <Navigate to="/login" />;
// adminOnly mà không phải admin → <Navigate to="/events" />. Hiện tại cho qua hết để các trang xem được.
export default function ProtectedRoute({ adminOnly = false, children }) {
  return children;
}
