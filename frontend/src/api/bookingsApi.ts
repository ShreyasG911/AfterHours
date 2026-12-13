import type { ApiSuccessResponse, BookingItem, EmailDeliveryInfo } from '../types';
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

export async function resendBookingEmailApi(bookingId: string): Promise<EmailDeliveryInfo> {
  const { data } = await apiClient.post<ApiSuccessResponse<{ emailDelivery: EmailDeliveryInfo }>>(
    `/bookings/${bookingId}/resend-email`
  );
  return data.data.emailDelivery;
}

export async function downloadBookingPdfApi(
  bookingId: string,
  bookingReference: string
): Promise<void> {
  const response = await apiClient.get<Blob>(`/bookings/${bookingId}/ticket-pdf`, {
    responseType: 'blob',
  });

  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `afterhours-tickets-${bookingReference}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
