import mongoose, { type Document, Schema } from 'mongoose';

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

export interface IEvent {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  city: string;
  category: EventCategory;
  moods: EventMood[];
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  coverImage: string;
  featured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventDocument extends IEvent, Document {}

export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  city: string;
  category: EventCategory;
  moods: EventMood[];
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  ticketsSold: number;
  coverImage: string;
  featured: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<EventDocument>(
  {
    eventCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: EVENT_CATEGORIES,
    },
    moods: {
      type: [String],
      enum: EVENT_MOODS,
      default: [],
    },
    dateTime: {
      type: Date,
      required: true,
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 1,
    },
    availableSeats: {
      type: Number,
      required: true,
      min: 0,
    },
    coverImage: {
      type: String,
      required: true,
      trim: true,
    },
    featured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

eventSchema.index({ category: 1, dateTime: 1 });
eventSchema.index({ dateTime: 1, ticketPrice: 1 });
eventSchema.index({ city: 1, dateTime: 1 });

export function toEventDto(event: EventDocument, ticketsSold = 0): EventDto {
  return {
    id: event._id.toString(),
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    city: event.city || '',
    category: event.category,
    moods: event.moods || [],
    dateTime: event.dateTime,
    ticketPrice: event.ticketPrice,
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    ticketsSold,
    coverImage: event.coverImage,
    featured: Boolean(event.featured),
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

export const Event = mongoose.model<EventDocument>('Event', eventSchema);
