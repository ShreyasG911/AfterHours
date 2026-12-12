import type { ApiSuccessResponse, BookingItem } from '../types';
import { apiClient } from './client';

export async function bookTicketsApi(eventId: string, tickets: number): Promise<BookingItem> {
  const { data } = await apiClient.post<ApiSuccessResponse<{ booking: BookingItem }>>(
    `/events/${eventId}/book`,
    { tickets }
  );
  return data.data.booking;
}

export async function getMyBookingsApi(): Promise<BookingItem[]> {
  const { data } = await apiClient.get<ApiSuccessResponse<{ bookings: BookingItem[] }>>(
    '/bookings/me'
  );
  return data.data.bookings;
}

export async function cancelBookingApi(bookingId: string): Promise<BookingItem> {
  const { data } = await apiClient.post<ApiSuccessResponse<{ booking: BookingItem }>>(
    `/bookings/${bookingId}/cancel`
  );
  return data.data.booking;
}
