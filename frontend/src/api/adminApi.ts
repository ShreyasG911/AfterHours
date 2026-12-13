import type {
  AdminBookingItem,
  AdminOverview,
  ApiSuccessResponse,
  BookingItem,
  TicketPass,
} from '../types';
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

export async function verifyTicketApi(qrPayload: string): Promise<{
  valid: boolean;
  pass: TicketPass;
  booking: BookingItem;
}> {
  const { data } = await apiClient.post<
    ApiSuccessResponse<{ valid: boolean; pass: TicketPass; booking: BookingItem }>
  >('/admin/tickets/verify', { qrPayload });
  return data.data;
}
