import axios from 'axios';

// Gọi thẳng backend (backend bật CORS). Đổi địa chỉ bằng REACT_APP_API_URL nếu cần.
const api = axios.create({ baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const errMsg = (err) => err.response?.data?.message || 'Có lỗi xảy ra';

export default api;
