import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'cleanova_staff_jwt';
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:5000';

export const tokenStore = {
  get: () => SecureStore.getItemAsync(TOKEN_KEY),
  set: (t) => SecureStore.setItemAsync(TOKEN_KEY, t),
  clear: () => SecureStore.deleteItemAsync(TOKEN_KEY),
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 20000 });

api.interceptors.request.use(async (config) => {
  const token = await tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401 && !err.config.url.includes('/auth/google')) {
      await tokenStore.clear();
      onUnauthorized();
    }
    err.message = err.response?.data?.error
      || (err.code === 'ECONNABORTED' ? 'Request timed out. Check your connection.' : 'No internet connection or server unreachable.');
    return Promise.reject(err);
  },
);

export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const cap = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
