// Chủ sở hữu: TV1 (dùng chung) — BR-17: danh mục/màu lấy một lần từ backend.
import { createContext, useContext, useEffect, useState } from 'react';
import api, { errMsg } from './api';

const CategoriesContext = createContext({ categories: [], error: '' });

export function CategoriesProvider({ children }) {
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    api.get('/public/categories').then(({ data }) => {
      if (active) setCategories(data.map((category) => ({
        ...category, tint: `color-mix(in srgb, ${category.color} 14%, white)`,
      })));
    }, (err) => { if (active) setError(errMsg(err)); });
    return () => { active = false; };
  }, []);
  return <CategoriesContext.Provider value={{ categories, error }}>{children}</CategoriesContext.Provider>;
}

export const useCategories = () => useContext(CategoriesContext);
