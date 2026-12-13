export const EVENT_CATEGORIES = [
  'Music',
  'Technology',
  'Business',
  'Sports',
  'Theatre',
  'Comedy',
  'Festivals',
  'Workshops',
] as const;

export const EVENT_MOODS = [
  'Live Music',
  'For the Creators',
  'Tech and Innovation',
  'Nightlife',
  'Something Different',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];
export type EventMood = (typeof EVENT_MOODS)[number];
export type UserRole = 'user' | 'admin';
export type BookingStatus = 'confirmed' | 'cancelled';

export type CollectionSlug =
  | 'weekend-edit'
  | 'music-after-dark'
  | 'future-of-technology'
  | 'punes-best';

export interface CuratedCollection {
  slug: CollectionSlug;
  title: string;
  subtitle: string;
  eyebrow: string;
  accentColor: string;
  coverImage: string;
}

export const CURATED_COLLECTIONS: CuratedCollection[] = [
  {
    slug: 'weekend-edit',
    title: 'The Weekend Edit',
    subtitle: 'Handpicked concerts, cellar comedy, and live rooms happening this Fri–Sun.',
    eyebrow: 'THIS WEEKEND',
    accentColor: '#1ED760',
    coverImage:
      'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=900&q=80',
  },
  {
    slug: 'music-after-dark',
    title: 'Music After Dark',
    subtitle: 'Analog synth sets, 360° warehouse sound systems, and intimate vinyl nights.',
    eyebrow: 'SONIC CURATION',
    accentColor: '#F59E0B',
    coverImage:
      'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=900&q=80',
  },
  {
    slug: 'future-of-technology',
    title: 'Future of Technology',
    subtitle: 'Systems talks, creative coding jams, and design-led builder forums.',
    eyebrow: 'TECH & CRAFT',
    accentColor: '#38BDF8',
    coverImage:
      'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=900&q=80',
  },
  {
    slug: 'punes-best',
    title: "Pune's Best Events",
    subtitle: 'From Koregaon Park courtyards to Baner studios and hilltop amphitheatres.',
    eyebrow: 'CITY SPOTLIGHT',
    accentColor: '#FB7185',
    coverImage:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=900&q=80',
  },
];

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  city: string;
  category: EventCategory;
  moods: EventMood[];
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  ticketsSold: number;
  coverImage: string;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  coverImage: string;
}

export interface TicketPass {
  ticketId: string;
  ticketNumber: number;
  qrToken: string;
  qrCodeDataUrl: string;
  checkedIn: boolean;
  checkedInAt?: string | null;
}

export interface EmailDeliveryInfo {
  status: 'sent' | 'preview' | 'failed' | 'pending';
  recipient: string;
  messageId?: string;
  previewUrl?: string;
  attachmentCount: number;
  sentAt?: string;
  error?: string;
}

export interface BookingItem {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  bookingDate: string;
  status: BookingStatus;
  cancelledAt: string | null;
  event: BookingEventSummary;
  passes?: TicketPass[];
  emailDelivery?: EmailDeliveryInfo;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverview {
  totalEvents: number;
  upcomingEvents: number;
  totalBookings: number;
  cancelledBookings: number;
  ticketsSold: number;
  totalAvailableSeats: number;
  totalCapacitySeats: number;
  grossRevenue: number;
}

export interface AdminBookingItem extends BookingItem {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
  };
}
