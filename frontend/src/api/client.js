import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('vellum_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.error?.message ||
      error?.message ||
      'Something went wrong. Please try again.';
    return Promise.reject({
      ...error,
      friendlyMessage: message,
      status: error?.response?.status,
      code: error?.response?.data?.error?.code,
    });
  }
);

export default api;
