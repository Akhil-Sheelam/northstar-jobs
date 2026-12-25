import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api';

export const api = axios.create({ baseURL: API_BASE_URL });

api.interceptors.request.use((config) => {
  const isJobListRead = config.method?.toLowerCase() === 'get'
    && /^\/?jobs\/?(?:\?|$)/.test(config.url || '')
    && !/(?:^|[?&])mine=(?:1|true|yes)(?:&|$)/i.test(config.url || '')
    && !['1', 'true', 'yes'].includes(String(config.params?.mine || '').toLowerCase());
  if (isJobListRead) {
    if (config.headers?.delete) config.headers.delete('Authorization');
    else if (config.headers) delete config.headers.Authorization;
    return config;
  }
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing;
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status !== 401 || original?._retry || !localStorage.getItem('refresh_token')) {
      return Promise.reject(error);
    }
    original._retry = true;
    try {
      // Use bare Axios here so a rejected refresh cannot enter this interceptor again.
      refreshing ||= axios.post(`${API_BASE_URL}/accounts/token/refresh/`, {
        refresh: localStorage.getItem('refresh_token'),
      });
      const response = await refreshing;
      localStorage.setItem('access_token', response.data.access);
      // Refresh rotation invalidates the previous refresh token on the backend.
      if (response.data.refresh) localStorage.setItem('refresh_token', response.data.refresh);
      original.headers.Authorization = `Bearer ${response.data.access}`;
      return api(original);
    } catch (refreshError) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      window.dispatchEvent(new Event('auth-expired'));
      return Promise.reject(refreshError);
    } finally {
      refreshing = null;
    }
  },
);

export const listData = (response) => response.data?.results ?? response.data ?? [];
export const errorMessage = (error) => {
  const data = error?.response?.data;
  if (!data) return 'Something went wrong. Please try again.';
  if (typeof data === 'string') return data;
  return Object.values(data).flat().join(' ');
};
