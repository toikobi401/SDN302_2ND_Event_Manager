// Chủ sở hữu: TV1 — xem docs/phan-cong-nghiep-vu.md
import { createContext, useContext } from 'react';

const AuthContext = createContext(null);

// TODO(TV1): giữ user (_id, name, email, role, lockedAt), lưu token vào localStorage 'token',
// khi mount có token thì GET /auth/me; login/register gọi /auth/login, /auth/register.
export function AuthProvider({ children }) {
  const todo = () => {
    throw new Error('TODO(TV1): AuthContext');
  };
  const value = { user: null, loading: false, login: todo, register: todo, logout: todo };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
