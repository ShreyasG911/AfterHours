import axios, { AxiosError } from 'axios';
import { ENV } from '@/config/env';
import type { ApiErrorResponse } from '../types';

export const TOKEN_STORAGE_KEY = 'afterhours_token';
export const UNAUTHORIZED_SESSION_EVENT = 'afterhours:unauthorized';

export const apiClient = axios.create({
  baseURL: ENV.API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const requestUrl = error.config?.url || '';
      const isCredentialAttempt =
        requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
      if (!isCredentialAttempt && window.localStorage.getItem(TOKEN_STORAGE_KEY)) {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.dispatchEvent(new CustomEvent(UNAUTHORIZED_SESSION_EVENT));
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorResponse>;
    const serverMessage = axiosErr.response?.data?.error?.message;
    if (serverMessage) {
      return serverMessage;
    }
    if (axiosErr.message) {
      return axiosErr.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
