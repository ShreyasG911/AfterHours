import type { ClientSession, FilterQuery, SortOrder } from 'mongoose';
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
import { withOptionalTransaction } from '../utils/transaction';
import type {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/eventValidator';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function getTicketsSoldMap(
  events: EventDocument[],
  session?: ClientSession | null
): Promise<Map<string, number>> {
  if (events.length === 0) {
    return new Map();
  }

  const eventIds = events.map((event) => event._id);
  const pipeline = Booking.aggregate<{ _id: unknown; total: number }>([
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

  if (session) {
    pipeline.session(session);
  }

  const aggregated = await pipeline;

  const map = new Map<string, number>();
  for (const row of aggregated) {
    map.set(String(row._id), row.total);
  }
  return map;
}

async function enrichEventsWithSoldCount(
  events: EventDocument[],
  session?: ClientSession | null
): Promise<EventDto[]> {
  const soldMap = await getTicketsSoldMap(events, session);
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

const MAX_CAPACITY_CAS_RETRIES = 3;

function pickEventMetadataUpdates(input: UpdateEventInput): Record<string, unknown> {
  const metadata: Record<string, unknown> = {};
  if (input.eventCode !== undefined) metadata.eventCode = input.eventCode;
  if (input.name !== undefined) metadata.name = input.name;
  if (input.description !== undefined) metadata.description = input.description;
  if (input.venue !== undefined) metadata.venue = input.venue;
  if (input.city !== undefined) metadata.city = input.city;
  if (input.category !== undefined) metadata.category = input.category;
  if (input.moods !== undefined) metadata.moods = input.moods;
  if (input.dateTime !== undefined) metadata.dateTime = input.dateTime;
  if (input.ticketPrice !== undefined) metadata.ticketPrice = input.ticketPrice;
  if (input.coverImage !== undefined) metadata.coverImage = input.coverImage;
  if (input.featured !== undefined) metadata.featured = input.featured;
  return metadata;
}

async function getConfirmedBookedCount(
  eventId: EventDocument['_id'],
  session: ClientSession | null
): Promise<number> {
  const agg = Booking.aggregate<{ _id: null; booked: number }>([
    { $match: { eventId, status: 'confirmed' } },
    { $group: { _id: null, booked: { $sum: '$tickets' } } },
  ]);
  if (session) {
    agg.session(session);
  }
  const rows = await agg;
  return rows[0]?.booked || 0;
}

export async function updateEvent(
  eventId: string,
  input: UpdateEventInput
): Promise<EventDto> {
  if (
    'availableSeats' in (input as Record<string, unknown>) &&
    (input as Record<string, unknown>).availableSeats !== undefined
  ) {
    throw new AppError(
      400,
      'INVALID_SEAT_CAPACITY',
      'availableSeats is managed automatically; update totalSeats or use add-seats'
    );
  }

  return withOptionalTransaction(async (session) => {
    if (input.eventCode) {
      const duplicate = await Event.findOne({
        eventCode: input.eventCode,
        _id: { $ne: eventId },
      }).session(session ?? null);
      if (duplicate) {
        throw new AppError(409, 'DUPLICATE_EVENT_CODE', 'An event with this code already exists');
      }
    }

    const metadata = pickEventMetadataUpdates(input);

    // Pure metadata update leaves seat counters untouched so concurrent bookings never lose decrements
    if (input.totalSeats === undefined) {
      if (Object.keys(metadata).length === 0) {
        throw new AppError(400, 'EMPTY_UPDATE', 'At least one event field must be provided for update');
      }

      const updated = await Event.findByIdAndUpdate(
        eventId,
        { $set: metadata },
        { new: true, runValidators: true, session: session ?? undefined }
      );
      if (!updated) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
      const [dto] = await enrichEventsWithSoldCount([updated], session);
      return dto;
    }

    const requestedTotalSeats = input.totalSeats;

    for (let attempt = 0; attempt < MAX_CAPACITY_CAS_RETRIES; attempt += 1) {
      const existing = await Event.findById(eventId).session(session ?? null);
      if (!existing) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }

      const confirmedBooked = await getConfirmedBookedCount(existing._id, session);
      const allocatedSeats = Math.max(confirmedBooked, existing.totalSeats - existing.availableSeats);

      if (requestedTotalSeats < allocatedSeats) {
        throw new AppError(
          400,
          'INVALID_SEAT_CAPACITY',
          `Total seats cannot be lower than tickets already booked (${allocatedSeats})`
        );
      }

      const seatDelta = requestedTotalSeats - existing.totalSeats;
      if (seatDelta === 0) {
        if (Object.keys(metadata).length === 0) {
          const [dto] = await enrichEventsWithSoldCount([existing], session);
          return dto;
        }

        const updated = await Event.findOneAndUpdate(
          { _id: eventId, totalSeats: existing.totalSeats },
          { $set: metadata },
          { new: true, runValidators: true, session: session ?? undefined }
        );
        if (updated) {
          const [dto] = await enrichEventsWithSoldCount([updated], session);
          return dto;
        }
        continue;
      }

      const filter: FilterQuery<EventDocument> = {
        _id: eventId,
        totalSeats: existing.totalSeats,
      };
      if (seatDelta < 0) {
        filter.availableSeats = { $gte: Math.abs(seatDelta) };
      }

      const updateDoc: Record<string, unknown> = {
        $inc: {
          totalSeats: seatDelta,
          availableSeats: seatDelta,
        },
      };
      if (Object.keys(metadata).length > 0) {
        updateDoc.$set = metadata;
      }

      const updated = await Event.findOneAndUpdate(filter, updateDoc, {
        new: true,
        runValidators: true,
        session: session ?? undefined,
      });

      if (updated) {
        const [dto] = await enrichEventsWithSoldCount([updated], session);
        return dto;
      }

      const latest = await Event.findById(eventId).session(session ?? null);
      if (!latest) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found');
      }
      const latestBooked = latest.totalSeats - latest.availableSeats;
      if (requestedTotalSeats < latestBooked) {
        throw new AppError(
          400,
          'INVALID_SEAT_CAPACITY',
          `Total seats cannot be lower than tickets already booked (${latestBooked})`
        );
      }
    }

    throw new AppError(
      409,
      'EVENT_UPDATE_CONFLICT',
      'Event capacity was modified concurrently; please retry'
    );
  });
}

export async function addSeatsToEvent(
  eventId: string,
  additionalSeats: number
): Promise<EventDto> {
  if (!Number.isInteger(additionalSeats) || additionalSeats < 1) {
    throw new AppError(
      400,
      'INVALID_SEAT_ADDITION',
      'additionalSeats must be a whole number of at least 1'
    );
  }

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
