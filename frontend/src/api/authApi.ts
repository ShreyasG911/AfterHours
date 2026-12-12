import type { ApiSuccessResponse, User } from '../types';
import { apiClient } from './client';

export interface AuthPayload {
  token: string;
  user: User;
}

export async function loginApi(payload: {
  email: string;
  password: string;
}): Promise<AuthPayload> {
  const { data } = await apiClient.post<ApiSuccessResponse<AuthPayload>>('/auth/login', payload);
  return data.data;
}

export async function registerApi(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthPayload> {
  const { data } = await apiClient.post<ApiSuccessResponse<AuthPayload>>('/auth/register', payload);
  return data.data;
}

export async function getMeApi(): Promise<User> {
  const { data } = await apiClient.get<ApiSuccessResponse<{ user: User }>>('/auth/me');
  return data.data.user;
}
