// Thay AuthContext thật trong test giao diện (không có backend). AuthContext thật có test riêng: src/AuthContext.test.js.
// Dùng: jest.mock('../AuthContext', () => require('../testing/fakeAuth'));  — người dùng lấy theo localStorage 'mockUserId'.
import { createContext, useContext, useState } from 'react';
import * as mock from '../mocks/api';
import { users } from '../mocks/data';

const Ctx = createContext(null);
const initial = () => {
  const u = users.find((x) => x._id === localStorage.getItem('mockUserId'));
  if (!u) return null;
  const { password, ...safe } = u;
  return safe;
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(initial);
  const login = async (email, password) => { const { user: u } = await mock.login(email, password); setUser(u); return u; };
  const register = async (name, email, password) => { const { user: u } = await mock.registerAccount({ name, email, password }); setUser(u); return u; };
  const logout = async () => { mock.logoutMock(); setUser(null); };
  return <Ctx.Provider value={{ user, setUser, loading: false, login, register, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
