import { z } from 'zod';
import { EVENT_CATEGORIES, EVENT_MOODS } from '../models/Event';

const optionalNonEmptyNumber = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? undefined : Number(val)),
  z.number().finite().min(0).optional()
);

const optionalDateString = z.preprocess(
  (val) => (val === '' || val === undefined || val === null ? undefined : String(val)),
  z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid date format').optional()
);

const categoryEnum = z.enum(EVENT_CATEGORIES);
const moodEnum = z.enum(EVENT_MOODS);

const safeDateTimeInput = z
  .union([z.string().trim().min(1, 'Event date and time is required'), z.date()])
  .pipe(z.coerce.date({ invalid_type_error: 'Invalid event date and time' }));

export const createEventSchema = z
  .object({
    eventCode: z
      .string({ required_error: 'Event code is required' })
      .trim()
      .min(2, 'Event code must be at least 2 characters')
      .max(40, 'Event code must not exceed 40 characters')
      .transform((v) => v.toUpperCase()),
    name: z
      .string({ required_error: 'Event name is required' })
      .trim()
      .min(2, 'Event name must be at least 2 characters')
      .max(160, 'Event name must not exceed 160 characters'),
    description: z
      .string({ required_error: 'Description is required' })
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(4000, 'Description must not exceed 4000 characters'),
    venue: z
      .string({ required_error: 'Venue is required' })
      .trim()
      .min(2, 'Venue must be at least 2 characters')
      .max(200, 'Venue must not exceed 200 characters'),
    city: z.string().trim().max(100).optional().default(''),
    category: categoryEnum,
    moods: z.array(moodEnum).optional().default([]),
    dateTime: safeDateTimeInput,
    ticketPrice: z
      .number({ required_error: 'Ticket price is required' })
      .finite('Ticket price must be a finite number')
      .min(0, 'Ticket price cannot be negative'),
    totalSeats: z
      .number({ required_error: 'Total seats is required' })
      .int('Total seats must be a whole number')
      .min(1, 'Total seats must be at least 1'),
    availableSeats: z
      .number()
      .int('Available seats must be a whole number')
      .min(0, 'Available seats cannot be negative')
      .optional(),
    coverImage: z
      .string({ required_error: 'Cover image is required' })
      .trim()
      .min(1, 'Cover image is required')
      .refine(
        (value) => value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/'),
        'Cover image must be a valid HTTP(S) URL or relative path'
      ),
    featured: z.boolean().optional().default(false),
  })
  .refine(
    (data) => data.availableSeats === undefined || data.availableSeats <= data.totalSeats,
    {
      message: 'Available seats cannot exceed total seats',
      path: ['availableSeats'],
    }
  );

export const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .transform((v) => v.toUpperCase())
      .optional(),
    name: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().min(10).max(4000).optional(),
    venue: z.string().trim().min(2).max(200).optional(),
    city: z.string().trim().max(100).optional(),
    category: categoryEnum.optional(),
    moods: z.array(moodEnum).optional(),
    dateTime: safeDateTimeInput.optional(),
    ticketPrice: z.number().finite('Ticket price must be a finite number').min(0).optional(),
    totalSeats: z.number().int('Total seats must be a whole number').min(1).optional(),
    availableSeats: z
      .unknown()
      .optional()
      .refine(
        (value) => value === undefined,
        'availableSeats is managed automatically; update totalSeats or use add-seats'
      ),
    coverImage: z
      .string()
      .trim()
      .refine(
        (value) => value.startsWith('http://') || value.startsWith('https://') || value.startsWith('/'),
        'Cover image must be a valid HTTP(S) URL or relative path'
      )
      .optional(),
    featured: z.boolean().optional(),
  })
  .refine(
    (data) =>
      Object.entries(data).some(([key, value]) => key !== 'availableSeats' && value !== undefined),
    {
      message: 'At least one event field must be provided for update',
    }
  );

export const addSeatsSchema = z.object({
  additionalSeats: z
    .number({ required_error: 'additionalSeats is required' })
    .int('additionalSeats must be a whole number')
    .min(1, 'additionalSeats must be at least 1'),
});

export const searchEventsQuerySchema = z
  .object({
    q: z.string().trim().optional(),
    venue: z.string().trim().optional(),
    category: z.string().trim().optional(),
    mood: z.string().trim().optional(),
    collection: z
      .enum(['weekend-edit', 'music-after-dark', 'future-of-technology', 'punes-best'])
      .optional(),
    from: optionalDateString,
    to: optionalDateString,
    minPrice: optionalNonEmptyNumber,
    maxPrice: optionalNonEmptyNumber,
    upcoming: z.enum(['true', 'false']).optional(),
    sort: z
      .enum(['date_asc', 'date_desc', 'price_asc', 'price_desc', 'trending', 'recent'])
      .optional()
      .default('date_asc'),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: 'minPrice cannot be greater than maxPrice',
      path: ['minPrice'],
    }
  )
  .refine(
    (data) =>
      data.from === undefined ||
      data.to === undefined ||
      Date.parse(data.from) <= Date.parse(data.to),
    {
      message: 'from date cannot be after to date',
      path: ['from'],
    }
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
