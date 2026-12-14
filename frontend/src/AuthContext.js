// Chủ sở hữu: TV1 — BR-07, BR-08.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import api, { authenticateSession, clearSession, logoutSession, refreshSession } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const operation = useRef(0);

  useEffect(() => {
    let active = true;
    const version = operation.current;
    const expired = () => { setUser(null); };
    window.addEventListener('auth:expired', expired);
    const loadUser = localStorage.getItem('token')
      ? api.get('/auth/me').then(({ data }) => data)
      : refreshSession().then((data) => data.user);
    loadUser.then((currentUser) => {
      if (active && version === operation.current) setUser(currentUser);
    }).catch((err) => {
      if (active && version === operation.current && [401, 403].includes(err.response?.status)) clearSession();
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; window.removeEventListener('auth:expired', expired); };
  }, []);

  const authenticate = async (path, body) => {
    const version = ++operation.current;
    const data = await authenticateSession(path, body);
    if (version === operation.current) setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    operation.current += 1;
    try {
      await logoutSession();
    } finally {
      setUser(null);
    }
  };

  return <AuthContext.Provider value={{
    user, loading,
    setUser, // để trang Hồ sơ cập nhật tên trên menu sau PATCH /auth/me
    login: (email, password) => authenticate('/auth/login', { email, password }),
    register: (name, email, password) => authenticate('/auth/register', { name, email, password }),
    logout,
  }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
