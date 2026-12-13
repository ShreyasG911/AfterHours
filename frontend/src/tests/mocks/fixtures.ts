import type { BookingItem, EventItem, User } from '../../types';

const futureIso = (daysAhead: number) =>
  new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

const pastIso = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

export const mockUser: User = {
  id: 'user-1',
  name: 'Aarav Kulkarni',
  email: 'aarav@afterhours.test',
  role: 'user',
};

export const mockAdmin: User = {
  id: 'admin-1',
  name: 'Neha Admin',
  email: 'admin@afterhours.test',
  role: 'admin',
};

export const mockEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'AH-MUS-101',
    name: 'Midnight Analog Sessions',
    description: 'Four hours of modular synth sets in Koregaon Park.',
    venue: 'High Spirits Courtyard, Pune',
    city: 'Pune',
    category: 'Music',
    moods: ['Live Music', 'Nightlife'],
    dateTime: futureIso(2),
    ticketPrice: 1499,
    totalSeats: 120,
    availableSeats: 42,
    ticketsSold: 78,
    coverImage: 'https://example.com/music.jpg',
    featured: true,
    createdAt: pastIso(5),
    updatedAt: pastIso(1),
  },
  {
    id: 'evt-2',
    eventCode: 'AH-TEC-201',
    name: 'Distributed Systems After Dark',
    description: 'Architecture talks on streaming and consistency.',
    venue: 'BIC Auditorium, Bengaluru',
    city: 'Bengaluru',
    category: 'Technology',
    moods: ['Tech and Innovation', 'For the Creators'],
    dateTime: futureIso(6),
    ticketPrice: 799,
    totalSeats: 100,
    availableSeats: 5,
    ticketsSold: 95,
    coverImage: 'https://example.com/tech.jpg',
    featured: false,
    createdAt: pastIso(3),
    updatedAt: pastIso(1),
  },
];

export const mockBookings: BookingItem[] = [
  {
    id: 'bk-1',
    bookingReference: 'AH-26-ABCD1234',
    userId: 'user-1',
    eventId: 'evt-1',
    tickets: 2,
    ticketPriceAtBooking: 1499,
    totalPrice: 2998,
    bookingDate: pastIso(1),
    status: 'confirmed',
    cancelledAt: null,
    event: {
      id: 'evt-1',
      eventCode: 'AH-MUS-101',
      name: 'Midnight Analog Sessions',
      venue: 'High Spirits Courtyard, Pune',
      category: 'Music',
      dateTime: futureIso(2),
      coverImage: 'https://example.com/music.jpg',
    },
    passes: [
      {
        ticketId: '11111111-1111-4111-8111-111111111111',
        ticketNumber: 1,
        qrToken: '{"t":"11111111-1111-4111-8111-111111111111","r":"AH-26-ABCD1234","e":"evt-1","s":"sig1"}',
        qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        checkedIn: false,
        checkedInAt: null,
      },
      {
        ticketId: '22222222-2222-4222-8222-222222222222',
        ticketNumber: 2,
        qrToken: '{"t":"22222222-2222-4222-8222-222222222222","r":"AH-26-ABCD1234","e":"evt-1","s":"sig2"}',
        qrCodeDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        checkedIn: false,
        checkedInAt: null,
      },
    ],
    emailDelivery: {
      status: 'sent',
      recipient: 'aarav@afterhours.test',
      attachmentCount: 3,
    },
    createdAt: pastIso(1),
    updatedAt: pastIso(1),
  },
  {
    id: 'bk-2',
    bookingReference: 'AH-26-PAST9999',
    userId: 'user-1',
    eventId: 'evt-old',
    tickets: 1,
    ticketPriceAtBooking: 599,
    totalPrice: 599,
    bookingDate: pastIso(15),
    status: 'confirmed',
    cancelledAt: null,
    event: {
      id: 'evt-old',
      eventCode: 'AH-COM-001',
      name: 'Cellar Comedy Throwback',
      venue: 'The Habitat, Mumbai',
      category: 'Comedy',
      dateTime: pastIso(10),
      coverImage: 'https://example.com/comedy.jpg',
    },
    createdAt: pastIso(15),
    updatedAt: pastIso(15),
  },
];
