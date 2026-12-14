import axios from 'axios';
import { useAuth } from '../store/authStore';

export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  withCredentials: true, // sends the httpOnly refresh cookie
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = useAuth.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Single-flight refresh: many parallel 401s trigger only one /auth/refresh call.
let refreshing = null;
export function refreshAccessToken() {
  if (!refreshing) {
    refreshing = axios
      .post(`${API_URL}/api/auth/refresh`, null, { withCredentials: true })
      .then(({ data }) => {
        useAuth.getState().setAuth(data.user, data.accessToken);
        return data.accessToken;
      })
      .catch((err) => {
        useAuth.getState().clear();
        throw err;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    // Login, register and refresh must not trigger a refresh themselves.
    const isAuthCall = /^\/auth\/(login|register|refresh)/.test(original?.url || '');
    if (status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;
      try {
        await refreshAccessToken();
        return api(original);
      } catch {
        /* fall through */
      }
    }
    return Promise.reject(error);
  }
);

/** Extracts a friendly message from the API error envelope. */
export function errorMessage(err, fallback = 'Something went wrong') {
  return err?.response?.data?.error?.message || err?.message || fallback;
}
