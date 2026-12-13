import type { FilterQuery } from 'mongoose';
import { Booking, type BookingDocument, type BookingStatus } from '../models/Booking';
import { Event } from '../models/Event';
import { type UserDocument } from '../models/User';
import { type BookingDto, toBookingDto } from './bookingService';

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

export interface AdminBookingDto extends Omit<BookingDto, 'passes'> {
  passes: Array<{
    ticketId: string;
    ticketNumber: number;
    checkedIn: boolean;
    checkedInAt?: Date | null;
  }>;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const now = new Date();

  const [totalEvents, upcomingEvents, seatTotals, bookingAgg] = await Promise.all([
    Event.countDocuments(),
    Event.countDocuments({ dateTime: { $gt: now } }),
    Event.aggregate<{ _id: null; available: number; capacity: number }>([
      {
        $group: {
          _id: null,
          available: { $sum: '$availableSeats' },
          capacity: { $sum: '$totalSeats' },
        },
      },
    ]),
    Booking.aggregate<{
      _id: BookingStatus;
      count: number;
      tickets: number;
      revenue: number;
    }>([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          tickets: { $sum: '$tickets' },
          revenue: { $sum: '$totalPrice' },
        },
      },
    ]),
  ]);

  const confirmedStats = bookingAgg.find((row) => row._id === 'confirmed');
  const cancelledStats = bookingAgg.find((row) => row._id === 'cancelled');

  return {
    totalEvents,
    upcomingEvents,
    totalBookings: confirmedStats?.count || 0,
    cancelledBookings: cancelledStats?.count || 0,
    ticketsSold: confirmedStats?.tickets || 0,
    totalAvailableSeats: seatTotals[0]?.available || 0,
    totalCapacitySeats: seatTotals[0]?.capacity || 0,
    grossRevenue: Math.round((confirmedStats?.revenue || 0) * 100) / 100,
  };
}

function isPopulatedUser(value: unknown): value is UserDocument {
  return Boolean(value && typeof value === 'object' && 'email' in value && 'name' in value);
}

export async function listAllBookings(filters?: {
  status?: BookingStatus;
  eventId?: string;
}): Promise<AdminBookingDto[]> {
  const query: FilterQuery<BookingDocument> = {};
  if (filters?.status) {
    query.status = filters.status;
  }
  if (filters?.eventId) {
    query.eventId = filters.eventId;
  }

  const bookings = await Booking.find(query)
    .select('-passes.qrCodeDataUrl -passes.qrToken')
    .populate('eventId')
    .populate('userId', 'name email role')
    .sort({ bookingDate: -1, createdAt: -1 });

  return bookings.map((booking) => {
    const rawUser = booking.userId as unknown;
    const populatedUser = isPopulatedUser(rawUser) ? rawUser : null;
    const baseDto = toBookingDto(booking);

    return {
      ...baseDto,
      passes: baseDto.passes.map(({ ticketId, ticketNumber, checkedIn, checkedInAt }) => ({
        ticketId,
        ticketNumber,
        checkedIn,
        checkedInAt: checkedInAt ?? null,
      })),
      user: populatedUser
        ? {
            id: populatedUser._id.toString(),
            name: populatedUser.name,
            email: populatedUser.email,
            role: populatedUser.role,
          }
        : null,
    };
  });
}
