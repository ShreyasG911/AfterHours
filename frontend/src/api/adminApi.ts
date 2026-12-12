import type { AdminBookingItem, AdminOverview, ApiSuccessResponse } from '../types';
import { apiClient } from './client';

export async function getAdminOverviewApi(): Promise<AdminOverview> {
  const { data } = await apiClient.get<ApiSuccessResponse<{ overview: AdminOverview }>>(
    '/admin/overview'
  );
  return data.data.overview;
}

export async function getAdminBookingsApi(filters?: {
  status?: 'confirmed' | 'cancelled' | '';
  eventId?: string;
}): Promise<AdminBookingItem[]> {
  const params: Record<string, string> = {};
  if (filters?.status) params.status = filters.status;
  if (filters?.eventId) params.eventId = filters.eventId;

  const { data } = await apiClient.get<ApiSuccessResponse<{ bookings: AdminBookingItem[] }>>(
    '/admin/bookings',
    { params }
  );
  return data.data.bookings;
}
