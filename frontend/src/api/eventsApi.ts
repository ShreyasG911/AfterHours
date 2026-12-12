import type {
  ApiSuccessResponse,
  CollectionSlug,
  EventCategory,
  EventItem,
  EventMood,
} from '../types';
import { apiClient } from './client';

export type EventSortOption =
  | 'date_asc'
  | 'date_desc'
  | 'price_asc'
  | 'price_desc'
  | 'trending'
  | 'recent';

export interface SearchEventsParams {
  q?: string;
  venue?: string;
  category?: string;
  mood?: string;
  collection?: CollectionSlug | '';
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: EventSortOption;
  upcoming?: 'true' | 'false';
}

export interface UpsertEventPayload {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  city?: string;
  category: EventCategory;
  moods?: EventMood[];
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  coverImage: string;
  featured?: boolean;
}

export async function listEventsApi(options?: {
  sort?: EventSortOption;
  upcoming?: boolean;
}): Promise<EventItem[]> {
  const params: Record<string, string> = {};
  if (options?.sort) params.sort = options.sort;
  if (options?.upcoming) params.upcoming = 'true';

  const { data } = await apiClient.get<ApiSuccessResponse<{ events: EventItem[] }>>('/events', {
    params,
  });
  return data.data.events;
}

export async function searchEventsApi(params: SearchEventsParams): Promise<EventItem[]> {
  const cleanParams: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      cleanParams[key] = value;
    }
  }

  const { data } = await apiClient.get<ApiSuccessResponse<{ events: EventItem[] }>>(
    '/events/search',
    { params: cleanParams }
  );
  return data.data.events;
}

export async function getEventByIdApi(id: string): Promise<{
  event: EventItem;
  relatedEvents: EventItem[];
}> {
  const { data } = await apiClient.get<
    ApiSuccessResponse<{ event: EventItem; relatedEvents: EventItem[] }>
  >(`/events/${id}`);
  return data.data;
}

export async function createEventApi(payload: UpsertEventPayload): Promise<EventItem> {
  const { data } = await apiClient.post<ApiSuccessResponse<{ event: EventItem }>>(
    '/events',
    payload
  );
  return data.data.event;
}

export async function updateEventApi(
  id: string,
  payload: Partial<UpsertEventPayload>
): Promise<EventItem> {
  const { data } = await apiClient.put<ApiSuccessResponse<{ event: EventItem }>>(
    `/events/${id}`,
    payload
  );
  return data.data.event;
}

export async function deleteEventApi(id: string): Promise<void> {
  await apiClient.delete(`/events/${id}`);
}

export async function addEventSeatsApi(id: string, additionalSeats: number): Promise<EventItem> {
  const { data } = await apiClient.post<ApiSuccessResponse<{ event: EventItem }>>(
    `/events/${id}/add-seats`,
    { additionalSeats }
  );
  return data.data.event;
}
