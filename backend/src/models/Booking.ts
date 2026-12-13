import mongoose, { type Document, Schema } from 'mongoose';

export type BookingStatus = 'confirmed' | 'cancelled';
export type EmailDeliveryStatus = 'sent' | 'preview' | 'failed' | 'pending';

export interface EventSnapshot {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  coverImage: string;
}

export interface TicketPass {
  ticketId: string;
  ticketNumber: number;
  qrToken: string;
  qrCodeDataUrl: string;
  checkedIn: boolean;
  checkedInAt?: Date | null;
}

export interface EmailDeliveryInfo {
  status: EmailDeliveryStatus;
  recipient: string;
  messageId?: string;
  previewUrl?: string;
  attachmentCount: number;
  sentAt?: Date;
  error?: string;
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
  passes: TicketPass[];
  emailDelivery?: EmailDeliveryInfo;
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

const ticketPassSchema = new Schema<TicketPass>(
  {
    ticketId: { type: String, required: true },
    ticketNumber: { type: Number, required: true, min: 1 },
    qrToken: { type: String, required: true },
    qrCodeDataUrl: { type: String, required: true },
    checkedIn: { type: Boolean, default: false, required: true },
    checkedInAt: { type: Date, default: null },
  },
  { _id: false }
);

const emailDeliverySchema = new Schema<EmailDeliveryInfo>(
  {
    status: {
      type: String,
      enum: ['sent', 'preview', 'failed', 'pending'],
      default: 'pending',
    },
    recipient: { type: String, default: '' },
    messageId: { type: String },
    previewUrl: { type: String },
    attachmentCount: { type: Number, default: 0 },
    sentAt: { type: Date },
    error: { type: String },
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
    passes: {
      type: [ticketPassSchema],
      default: [],
    },
    emailDelivery: {
      type: emailDeliverySchema,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

bookingSchema.index({ userId: 1, bookingDate: -1 });
bookingSchema.index({ eventId: 1, status: 1 });
bookingSchema.index({ 'passes.ticketId': 1 }, { unique: true, sparse: true });

export const Booking = mongoose.model<BookingDocument>('Booking', bookingSchema);
