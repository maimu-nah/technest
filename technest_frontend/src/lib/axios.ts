import axios from 'axios';
import { getSession, signOut } from 'next-auth/react';

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
});

api.interceptors.request.use(async (config) => {
  if (typeof window !== 'undefined') {
    const session = await getSession();
    const token = (session as any)?.accessToken as string | undefined;
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

let signingOut = false;

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const status = err?.response?.status;
    const url = String(err?.config?.url || '');
    // Don't auto-signout for auth endpoints themselves.
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');

    if (typeof window !== 'undefined' && status === 401 && !isAuthCall && !signingOut) {
      signingOut = true;
      try {
        await signOut({ redirect: false });
      } finally {
        signingOut = false;
      }
    }
    return Promise.reject(err);
  }
);

export default api;
