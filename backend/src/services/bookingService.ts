import mongoose, { type ClientSession } from 'mongoose';
import { loadConfig } from '../config/env';
import {
  Booking,
  type BookingDocument,
  type BookingStatus,
  type EmailDeliveryInfo,
  type TicketPass,
} from '../models/Booking';
import { Event, type EventDocument } from '../models/Event';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { calculateTotalPrice } from '../utils/money';
import { generateBookingReference } from '../utils/reference';
import { generateTicketPasses, verifyQrPayload } from '../utils/ticketQr';
import { sendBookingTicketsEmail } from './emailService';
import { generateTicketPdfBuffer } from './ticketPdfService';

export interface BookingEventSummary {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  coverImage: string;
}

export interface BookingDto {
  id: string;
  bookingReference: string;
  userId: string;
  eventId: string;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  bookingDate: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
  event: BookingEventSummary;
  passes: TicketPass[];
  emailDelivery?: EmailDeliveryInfo;
  createdAt: Date;
  updatedAt: Date;
}

function isPopulatedEvent(value: unknown): value is EventDocument {
  return Boolean(value && typeof value === 'object' && 'name' in value && 'eventCode' in value);
}

export function toBookingDto(booking: BookingDocument): BookingDto {
  const rawEvent = booking.eventId as unknown;
  const populated = isPopulatedEvent(rawEvent) ? rawEvent : null;
  const eventId = populated ? populated._id.toString() : String(booking.eventId);

  const eventSummary: BookingEventSummary = populated
    ? {
        id: populated._id.toString(),
        eventCode: populated.eventCode,
        name: populated.name,
        venue: populated.venue,
        category: populated.category,
        dateTime: populated.dateTime,
        coverImage: populated.coverImage,
      }
    : {
        id: eventId,
        eventCode: booking.eventSnapshot.eventCode,
        name: booking.eventSnapshot.name,
        venue: booking.eventSnapshot.venue,
        category: booking.eventSnapshot.category,
        dateTime: booking.eventSnapshot.dateTime,
        coverImage: booking.eventSnapshot.coverImage,
      };

  return {
    id: booking._id.toString(),
    bookingReference: booking.bookingReference,
    userId: booking.userId.toString(),
    eventId,
    tickets: booking.tickets,
    ticketPriceAtBooking: booking.ticketPriceAtBooking,
    totalPrice: booking.totalPrice,
    bookingDate: booking.bookingDate,
    status: booking.status,
    cancelledAt: booking.cancelledAt ?? null,
    event: eventSummary,
    passes: (booking.passes || []).map((pass) => ({
      ticketId: pass.ticketId,
      ticketNumber: pass.ticketNumber,
      qrToken: pass.qrToken,
      qrCodeDataUrl: pass.qrCodeDataUrl,
      checkedIn: Boolean(pass.checkedIn),
      checkedInAt: pass.checkedInAt ?? null,
    })),
    emailDelivery: booking.emailDelivery
      ? {
          status: booking.emailDelivery.status,
          recipient: booking.emailDelivery.recipient,
          messageId: booking.emailDelivery.messageId,
          previewUrl: booking.emailDelivery.previewUrl,
          attachmentCount: booking.emailDelivery.attachmentCount,
          sentAt: booking.emailDelivery.sentAt,
          error: booking.emailDelivery.error,
        }
      : undefined,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
  };
}

export async function withOptionalTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const { mongodbTransactions } = loadConfig();
  if (!mongodbTransactions) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function bookEventTickets(
  userId: string,
  eventId: string,
  tickets: number
): Promise<BookingDto> {
  const now = new Date();

  const bookingDto = await withOptionalTransaction(async (session) => {
    const updatedEvent = await Event.findOneAndUpdate(
      {
        _id: eventId,
        dateTime: { $gt: now },
        availableSeats: { $gte: tickets },
      },
      { $inc: { availableSeats: -tickets } },
      { new: true, session: session ?? undefined }
    );

    if (!updatedEvent) {
      const existing = await Event.findById(eventId).session(session ?? null);
      if (!existing) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
      if (existing.dateTime <= now) {
        throw new AppError(400, 'PAST_EVENT_BOOKING', 'Past events cannot be booked');
      }
      throw new AppError(
        409,
        'INSUFFICIENT_SEATS',
        `Only ${existing.availableSeats} seat(s) remaining for this event`
      );
    }

    const ticketPriceAtBooking = updatedEvent.ticketPrice;
    const totalPrice = calculateTotalPrice(ticketPriceAtBooking, tickets);
    const bookingReference = generateBookingReference();

    try {
      const passes = await generateTicketPasses(
        tickets,
        bookingReference,
        updatedEvent._id.toString()
      );

      const [created] = await Booking.create(
        [
          {
            bookingReference,
            userId,
            eventId: updatedEvent._id,
            tickets,
            ticketPriceAtBooking,
            totalPrice,
            bookingDate: now,
            status: 'confirmed',
            eventSnapshot: {
              eventCode: updatedEvent.eventCode,
              name: updatedEvent.name,
              venue: updatedEvent.venue,
              category: updatedEvent.category,
              dateTime: updatedEvent.dateTime,
              coverImage: updatedEvent.coverImage,
            },
            passes,
          },
        ],
        session ? { session } : undefined
      );

      await created.populate('eventId');
      return toBookingDto(created);
    } catch (error) {
      if (!session) {
        await Event.updateOne({ _id: updatedEvent._id }, { $inc: { availableSeats: tickets } });
      }
      throw error;
    }
  });

  // Dispatch ticket confirmation email outside the seat transaction so SMTP never blocks or fails bookings
  const user = await User.findById(userId);
  if (user) {
    const emailDelivery = await sendBookingTicketsEmail({
      recipientName: user.name,
      recipientEmail: user.email,
      booking: bookingDto,
    });

    await Booking.updateOne({ _id: bookingDto.id }, { $set: { emailDelivery } });
    return {
      ...bookingDto,
      emailDelivery,
    };
  }

  return bookingDto;
}

export async function getUserBookings(userId: string): Promise<BookingDto[]> {
  const bookings = await Booking.find({ userId })
    .populate('eventId')
    .sort({ bookingDate: -1, createdAt: -1 });

  return bookings.map(toBookingDto);
}

export async function cancelUserBooking(
  userId: string,
  bookingId: string
): Promise<BookingDto> {
  const existing = await Booking.findById(bookingId);
  if (!existing) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  }

  if (existing.userId.toString() !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings');
  }

  if (existing.status === 'cancelled') {
    throw new AppError(409, 'ALREADY_CANCELLED', 'Booking has already been cancelled');
  }

  const event = await Event.findById(existing.eventId);
  const eventStart = event ? event.dateTime : existing.eventSnapshot.dateTime;
  const now = new Date();

  if (eventStart <= now) {
    throw new AppError(
      400,
      'EVENT_ALREADY_STARTED',
      'Bookings can only be cancelled before the event starts'
    );
  }

  return withOptionalTransaction(async (session) => {
    const cancelled = await Booking.findOneAndUpdate(
      { _id: bookingId, userId, status: 'confirmed' },
      { $set: { status: 'cancelled', cancelledAt: now } },
      { new: true, session: session ?? undefined }
    );

    if (!cancelled) {
      throw new AppError(409, 'ALREADY_CANCELLED', 'Booking has already been cancelled');
    }

    if (event) {
      try {
        await Event.updateOne(
          { _id: cancelled.eventId },
          { $inc: { availableSeats: cancelled.tickets } },
          session ? { session } : undefined
        );
      } catch (error) {
        if (!session) {
          await Booking.updateOne(
            { _id: cancelled._id },
            { $set: { status: 'confirmed', cancelledAt: null } }
          );
        }
        throw error;
      }
    }

    await cancelled.populate('eventId');
    return toBookingDto(cancelled);
  });
}

async function loadOwnedBooking(userId: string, bookingId: string) {
  const booking = await Booking.findById(bookingId).populate('eventId');
  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  }
  if (booking.userId.toString() !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'You can only access your own bookings');
  }
  return booking;
}

export async function generateBookingPdfForUser(
  userId: string,
  bookingId: string
): Promise<{ filename: string; buffer: Buffer }> {
  const booking = await loadOwnedBooking(userId, bookingId);
  const user = await User.findById(userId);
  const dto = toBookingDto(booking);
  const buffer = await generateTicketPdfBuffer(dto, user?.name || 'Ticket Holder');

  return {
    filename: `afterhours-tickets-${dto.bookingReference}.pdf`,
    buffer,
  };
}

export async function resendBookingEmailForUser(
  userId: string,
  bookingId: string
): Promise<EmailDeliveryInfo> {
  const booking = await loadOwnedBooking(userId, bookingId);
  if (booking.status === 'cancelled') {
    throw new AppError(409, 'BOOKING_CANCELLED', 'Cannot resend tickets for a cancelled booking');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
  }

  const dto = toBookingDto(booking);
  const emailDelivery = await sendBookingTicketsEmail({
    recipientName: user.name,
    recipientEmail: user.email,
    booking: dto,
  });

  await Booking.updateOne({ _id: booking._id }, { $set: { emailDelivery } });
  return emailDelivery;
}

export async function verifyAndCheckInTicket(qrPayload: string): Promise<{
  valid: boolean;
  pass: TicketPass;
  booking: BookingDto;
}> {
  const { ticketId } = verifyQrPayload(qrPayload);

  const existing = await Booking.findOne({ 'passes.ticketId': ticketId }).populate('eventId');
  if (!existing) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'No ticket found for this QR code or ID');
  }

  if (existing.status === 'cancelled') {
    throw new AppError(
      409,
      'TICKET_CANCELLED',
      'This ticket belongs to a cancelled booking and is not valid for entry'
    );
  }

  const matchingPass = existing.passes.find((p) => p.ticketId === ticketId);
  if (!matchingPass) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket pass record not found');
  }

  if (matchingPass.checkedIn) {
    throw new AppError(
      409,
      'ALREADY_CHECKED_IN',
      `Ticket ${ticketId} was already checked in`
    );
  }

  const now = new Date();
  const updated = await Booking.findOneAndUpdate(
    {
      _id: existing._id,
      status: 'confirmed',
      passes: { $elemMatch: { ticketId, checkedIn: false } },
    },
    {
      $set: {
        'passes.$.checkedIn': true,
        'passes.$.checkedInAt': now,
      },
    },
    { new: true }
  ).populate('eventId');

  if (!updated) {
    throw new AppError(
      409,
      'ALREADY_CHECKED_IN',
      `Ticket ${ticketId} was already checked in`
    );
  }

  const dto = toBookingDto(updated);
  const checkedInPass = dto.passes.find((p) => p.ticketId === ticketId)!;

  return {
    valid: true,
    pass: checkedInPass,
    booking: dto,
  };
}
