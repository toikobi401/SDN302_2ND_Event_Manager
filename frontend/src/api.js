import axios from 'axios';

// Gọi /api qua proxy của CRA (frontend/package.json → http://localhost:5000)
const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const errMsg = (err) => err.response?.data?.message || 'Có lỗi xảy ra';

export default api;
