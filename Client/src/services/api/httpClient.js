import axios from 'axios';
import { ENV } from '../../app/config/env.js';
import {
  emitSessionExpired,
  sanitizeReturnPath,
  shouldTriggerSessionExpiryInterceptor,
} from '../../features/auth/services/sessionGuard.js';
import { authStorage } from '../storage/authStorage.js';

export const httpClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: ENV.REQUEST_TIMEOUT_MS,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

httpClient.interceptors.request.use(
  (config) => {
    const token = authStorage.getAccessToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
      config._hadAuthToken = true;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const currentPathname =
      typeof window !== 'undefined' ? window.location.pathname : '/';
    const currentSearch =
      typeof window !== 'undefined' ? window.location.search : '';
    const hadActiveSession = Boolean(
      error?.config?._hadAuthToken ||
        authStorage.getAccessToken() ||
        authStorage.getUserMeta()
    );

    if (
      shouldTriggerSessionExpiryInterceptor(error, {
        currentPathname,
        hadActiveSession,
      })
    ) {
      authStorage.clearAll();
      const fromPath = sanitizeReturnPath(`${currentPathname}${currentSearch}`);
      emitSessionExpired({
        from: fromPath,
        status: 401,
        code: error?.response?.data?.code || 'SESSION_EXPIRED',
      });
    }

    return Promise.reject(error);
  }
);

export default httpClient;
