import mongoose, { type Document, Schema } from 'mongoose';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface EventSnapshot {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  coverImage: string;
}

export interface IBooking {
  bookingReference: string;
  userId: mongoose.Types.ObjectId;
  eventId: mongoose.Types.ObjectId;
  tickets: number;
  ticketPriceAtBooking: number;
  totalPrice: number;
  bookingDate: Date;
  status: BookingStatus;
  cancelledAt?: Date | null;
  eventSnapshot: EventSnapshot;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingDocument extends IBooking, Document {}

const eventSnapshotSchema = new Schema<EventSnapshot>(
  {
    eventCode: { type: String, required: true },
    name: { type: String, required: true },
    venue: { type: String, required: true },
    category: { type: String, required: true },
    dateTime: { type: Date, required: true },
    coverImage: { type: String, required: true },
  },
  { _id: false }
);

const bookingSchema = new Schema<BookingDocument>(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
    },
    ticketPriceAtBooking: {
      type: Number,
      required: true,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    bookingDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled'],
      required: true,
      default: 'confirmed',
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    eventSnapshot: {
      type: eventSnapshotSchema,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

bookingSchema.index({ userId: 1, bookingDate: -1 });
bookingSchema.index({ eventId: 1, status: 1 });

export const Booking = mongoose.model<BookingDocument>('Booking', bookingSchema);
