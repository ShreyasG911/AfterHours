import type { FilterQuery, SortOrder } from 'mongoose';
import { Booking } from '../models/Booking';
import {
  Event,
  EVENT_CATEGORIES,
  EVENT_MOODS,
  type EventDocument,
  type EventDto,
  toEventDto,
} from '../models/Event';
import { AppError } from '../utils/AppError';
import type {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/eventValidator';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getTicketsSoldMap(
  events: EventDocument[]
): Promise<Map<string, number>> {
  if (events.length === 0) {
    return new Map();
  }

  const eventIds = events.map((event) => event._id);
  const aggregated = await Booking.aggregate<{ _id: unknown; total: number }>([
    {
      $match: {
        eventId: { $in: eventIds },
        status: 'confirmed',
      },
    },
    {
      $group: {
        _id: '$eventId',
        total: { $sum: '$tickets' },
      },
    },
  ]);

  const map = new Map<string, number>();
  for (const row of aggregated) {
    map.set(String(row._id), row.total);
  }
  return map;
}

async function enrichEventsWithSoldCount(events: EventDocument[]): Promise<EventDto[]> {
  const soldMap = await getTicketsSoldMap(events);
  return events.map((event) => toEventDto(event, soldMap.get(event._id.toString()) || 0));
}

function getMongooseSort(sort: SearchEventsQuery['sort']): Record<string, SortOrder> {
  switch (sort) {
    case 'date_desc':
      return { dateTime: -1 };
    case 'price_asc':
      return { ticketPrice: 1, dateTime: 1 };
    case 'price_desc':
      return { ticketPrice: -1, dateTime: 1 };
    case 'recent':
      return { createdAt: -1 };
    case 'date_asc':
    case 'trending':
    default:
      return { dateTime: 1 };
  }
}

function sortTrendingDtos(events: EventDto[]): EventDto[] {
  return [...events].sort((a, b) => {
    if (b.ticketsSold !== a.ticketsSold) {
      return b.ticketsSold - a.ticketsSold;
    }
    return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
  });
}

function resolveUpcomingWeekendBounds(now = new Date()): { start: Date; end: Date } {
  const day = now.getDay(); // 0 Sun .. 6 Sat
  const start = new Date(now);
  const end = new Date(now);

  if (day === 5 || day === 6 || day === 0) {
    start.setHours(0, 0, 0, 0);
    const daysUntilSunday = day === 0 ? 0 : 7 - day;
    end.setDate(now.getDate() + daysUntilSunday);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  const daysUntilFriday = 5 - day;
  start.setDate(now.getDate() + daysUntilFriday);
  start.setHours(0, 0, 0, 0);
  end.setDate(start.getDate() + 2);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function parseEndDate(rawDate: string): Date {
  const parsed = new Date(rawDate);
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
    parsed.setUTCHours(23, 59, 59, 999);
  }
  return parsed;
}

export async function createEvent(input: CreateEventInput): Promise<EventDto> {
  const existing = await Event.findOne({ eventCode: input.eventCode });
  if (existing) {
    throw new AppError(409, 'DUPLICATE_EVENT_CODE', 'An event with this code already exists');
  }

  const availableSeats = input.availableSeats ?? input.totalSeats;
  const event = await Event.create({
    ...input,
    availableSeats,
  });

  return toEventDto(event, 0);
}

export async function listEvents(options?: {
  sort?: SearchEventsQuery['sort'];
  upcoming?: boolean;
}): Promise<EventDto[]> {
  const sortMode = options?.sort || 'date_asc';
  const filter: FilterQuery<EventDocument> = {};
  if (options?.upcoming) {
    filter.dateTime = { $gt: new Date() };
  }

  const events = await Event.find(filter).sort(getMongooseSort(sortMode));
  const dtos = await enrichEventsWithSoldCount(events);
  return sortMode === 'trending' ? sortTrendingDtos(dtos) : dtos;
}

export async function searchEvents(query: SearchEventsQuery): Promise<EventDto[]> {
  const filter: FilterQuery<EventDocument> = {};
  const andConditions: FilterQuery<EventDocument>[] = [];

  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), 'i');
    andConditions.push({
      $or: [{ name: regex }, { venue: regex }, { city: regex }, { eventCode: regex }],
    });
  }

  if (query.venue) {
    andConditions.push({ venue: new RegExp(escapeRegex(query.venue), 'i') });
  }

  if (query.category) {
    const matchedCategory = EVENT_CATEGORIES.find(
      (c) => c.toLowerCase() === query.category!.toLowerCase()
    );
    andConditions.push({ category: matchedCategory || query.category });
  }

  if (query.mood) {
    const matchedMood = EVENT_MOODS.find(
      (m) => m.toLowerCase() === query.mood!.toLowerCase()
    );
    andConditions.push({ moods: matchedMood || query.mood });
  }

  if (query.collection) {
    switch (query.collection) {
      case 'weekend-edit': {
        const { start, end } = resolveUpcomingWeekendBounds();
        andConditions.push({ dateTime: { $gte: start, $lte: end } });
        break;
      }
      case 'music-after-dark':
        andConditions.push({
          $or: [
            { category: { $in: ['Music', 'Festivals'] } },
            { moods: { $in: ['Live Music', 'Nightlife'] } },
          ],
        });
        break;
      case 'future-of-technology':
        andConditions.push({
          $or: [
            { category: { $in: ['Technology', 'Workshops', 'Business'] } },
            { moods: 'Tech and Innovation' },
          ],
        });
        break;
      case 'punes-best':
        andConditions.push({
          $or: [{ city: /pune/i }, { venue: /pune/i }],
        });
        break;
    }
  }

  if (query.upcoming === 'true') {
    andConditions.push({ dateTime: { $gt: new Date() } });
  }

  if (query.from || query.to) {
    const dateRange: Record<string, Date> = {};
    if (query.from) {
      dateRange.$gte = new Date(query.from);
    }
    if (query.to) {
      dateRange.$lte = parseEndDate(query.to);
    }
    andConditions.push({ dateTime: dateRange });
  }

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceRange: Record<string, number> = {};
    if (query.minPrice !== undefined) {
      priceRange.$gte = query.minPrice;
    }
    if (query.maxPrice !== undefined) {
      priceRange.$lte = query.maxPrice;
    }
    andConditions.push({ ticketPrice: priceRange });
  }

  if (andConditions.length > 0) {
    filter.$and = andConditions;
  }

  const events = await Event.find(filter).sort(getMongooseSort(query.sort));
  const dtos = await enrichEventsWithSoldCount(events);
  return query.sort === 'trending' ? sortTrendingDtos(dtos) : dtos;
}

export async function getEventDetails(eventId: string): Promise<{
  event: EventDto;
  relatedEvents: EventDto[];
}> {
  const event = await Event.findById(eventId);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }

  const relatedDocs = await Event.find({
    _id: { $ne: event._id },
    dateTime: { $gt: new Date() },
    $or: [
      { category: event.category },
      ...(event.city ? [{ city: event.city }] : []),
    ],
  })
    .sort({ dateTime: 1 })
    .limit(4);

  const [eventDto] = await enrichEventsWithSoldCount([event]);
  const relatedEvents = await enrichEventsWithSoldCount(relatedDocs);

  return { event: eventDto, relatedEvents };
}

export async function updateEvent(
  eventId: string,
  input: UpdateEventInput
): Promise<EventDto> {
  const existing = await Event.findById(eventId);
  if (!existing) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }

  if (input.eventCode && input.eventCode !== existing.eventCode) {
    const duplicate = await Event.findOne({
      eventCode: input.eventCode,
      _id: { $ne: existing._id },
    });
    if (duplicate) {
      throw new AppError(409, 'DUPLICATE_EVENT_CODE', 'An event with this code already exists');
    }
  }

  const allocatedSeats = existing.totalSeats - existing.availableSeats;
  const nextTotalSeats = input.totalSeats ?? existing.totalSeats;

  if (nextTotalSeats < allocatedSeats) {
    throw new AppError(
      400,
      'INVALID_SEAT_CAPACITY',
      `Total seats cannot be lower than tickets already booked (${allocatedSeats})`
    );
  }

  const nextAvailableSeats =
    input.availableSeats !== undefined
      ? input.availableSeats
      : input.totalSeats !== undefined
        ? nextTotalSeats - allocatedSeats
        : existing.availableSeats;

  if (nextAvailableSeats > nextTotalSeats) {
    throw new AppError(
      400,
      'INVALID_SEAT_CAPACITY',
      'Available seats cannot exceed total seats'
    );
  }

  Object.assign(existing, input, {
    totalSeats: nextTotalSeats,
    availableSeats: nextAvailableSeats,
  });

  await existing.save();
  const [dto] = await enrichEventsWithSoldCount([existing]);
  return dto;
}

export async function addSeatsToEvent(
  eventId: string,
  additionalSeats: number
): Promise<EventDto> {
  const updated = await Event.findByIdAndUpdate(
    eventId,
    { $inc: { totalSeats: additionalSeats, availableSeats: additionalSeats } },
    { new: true }
  );

  if (!updated) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }

  const [dto] = await enrichEventsWithSoldCount([updated]);
  return dto;
}

export async function deleteEvent(eventId: string): Promise<void> {
  const deleted = await Event.findByIdAndDelete(eventId);
  if (!deleted) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
  }
}
