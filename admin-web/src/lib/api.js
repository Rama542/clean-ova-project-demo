import axios from 'axios';

const TOKEN_KEY = 'cleanova_admin_jwt';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export const api = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`, timeout: 15000 });

api.interceptors.request.use((config) => {
  const t = getToken();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      setToken(null);
      window.dispatchEvent(new Event('cleanova:logout'));
    }
    err.message = err.response?.data?.error || (err.code === 'ECONNABORTED' ? 'Request timed out' : 'Network error — is the API running?');
    return Promise.reject(err);
  },
);

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const label = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
