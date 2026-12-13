import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../src/app';
import { Booking } from '../../src/models/Booking';
import { Event } from '../../src/models/Event';
import { createTestUser } from '../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

const futureDate = (daysFromNow: number): string => {
  const date = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return date.toISOString();
};

const baseEventPayload = (overrides: Record<string, unknown> = {}) => ({
  eventCode: `EVT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
  name: 'Midnight Analog Sessions',
  description: 'Intimate modular synth and live percussion showcase in Koregaon Park.',
  venue: 'High Spirits Café, Koregaon Park, Pune',
  city: 'Pune',
  category: 'Music',
  moods: ['Live Music', 'Nightlife'],
  dateTime: futureDate(10),
  ticketPrice: 999,
  totalSeats: 120,
  coverImage: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
  featured: true,
  ...overrides,
});

describe('Event Management & Search API (TDD)', () => {
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    const admin = await createTestUser({ role: 'admin', email: 'admin@afterhours.test' });
    const user = await createTestUser({ role: 'user', email: 'fan@afterhours.test' });
    adminToken = admin.token;
    userToken = user.token;
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('Authorization & Event Creation (POST /api/events)', () => {
    it('rejects unauthenticated requests with 401 and standard users with 403', async () => {
      const unauth = await request(app).post('/api/events').send(baseEventPayload());
      expect(unauth.status).toBe(401);

      const forbidden = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(baseEventPayload());
      expect(forbidden.status).toBe(403);
    });

    it('creates an event as admin and initializes availableSeats equal to totalSeats', async () => {
      const payload = baseEventPayload({ eventCode: 'evt-pune-01', totalSeats: 80, ticketPrice: 1250 });
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.event).toMatchObject({
        eventCode: 'EVT-PUNE-01',
        name: 'Midnight Analog Sessions',
        totalSeats: 80,
        availableSeats: 80,
        ticketPrice: 1250,
        category: 'Music',
      });
    });

    it('rejects duplicate eventCode case-insensitively with 409', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'EVT-DUP-100' }));

      const dupRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'evt-dup-100', name: 'Different Show' }));

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.success).toBe(false);
    });

    it('rejects invalid seat counts or negative prices with 400', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ totalSeats: 0, ticketPrice: -50 }));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Event Discovery & Search (GET /api/events, /api/events/search, /api/events/:id)', () => {
    beforeEach(async () => {
      const events = [
        baseEventPayload({
          eventCode: 'EVT-MUS-01',
          name: 'Afterhours Vinyl Collective',
          venue: 'antiSOCIAL, Mumbai',
          city: 'Mumbai',
          category: 'Music',
          moods: ['Live Music', 'Nightlife'],
          dateTime: futureDate(3),
          ticketPrice: 1500,
          totalSeats: 200,
        }),
        baseEventPayload({
          eventCode: 'EVT-TECH-01',
          name: 'Systems Engineering Summit',
          venue: 'Baner Tech Hub, Pune',
          city: 'Pune',
          category: 'Technology',
          moods: ['Tech and Innovation', 'For the Creators'],
          dateTime: futureDate(7),
          ticketPrice: 499,
          totalSeats: 150,
        }),
        baseEventPayload({
          eventCode: 'EVT-COM-01',
          name: 'Late Night Crowdwork',
          venue: 'The Habitat, Mumbai',
          city: 'Mumbai',
          category: 'Comedy',
          moods: ['Nightlife', 'Something Different'],
          dateTime: futureDate(14),
          ticketPrice: 799,
          totalSeats: 60,
        }),
      ];

      for (const item of events) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(item);
      }
    });

    it('lists events with ticketsSold metadata', async () => {
      const res = await request(app).get('/api/events');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.events).toHaveLength(3);
      expect(res.body.data.events[0].ticketsSold).toBe(0);
    });

    it('searches events by name, venue, category, mood, price range, and date range', async () => {
      const byName = await request(app).get('/api/events/search?q=Vinyl');
      expect(byName.status).toBe(200);
      expect(byName.body.data.events).toHaveLength(1);
      expect(byName.body.data.events[0].eventCode).toBe('EVT-MUS-01');

      const byVenue = await request(app).get('/api/events/search?venue=Baner');
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.data.events).toHaveLength(1);
      expect(byVenue.body.data.events[0].eventCode).toBe('EVT-TECH-01');

      const byCategoryAndPrice = await request(app).get(
        '/api/events/search?minPrice=500&maxPrice=1000&category=Comedy'
      );
      expect(byCategoryAndPrice.status).toBe(200);
      expect(byCategoryAndPrice.body.data.events).toHaveLength(1);
      expect(byCategoryAndPrice.body.data.events[0].eventCode).toBe('EVT-COM-01');

      const byMood = await request(app).get('/api/events/search?mood=Tech%20and%20Innovation');
      expect(byMood.status).toBe(200);
      expect(byMood.body.data.events).toHaveLength(1);
      expect(byMood.body.data.events[0].eventCode).toBe('EVT-TECH-01');

      const fromDate = futureDate(5);
      const toDate = futureDate(12);
      const byDateRange = await request(app).get(
        `/api/events/search?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`
      );
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.data.events).toHaveLength(1);
      expect(byDateRange.body.data.events[0].eventCode).toBe('EVT-TECH-01');
    });

    it('sorts search results by price ascending and descending', async () => {
      const ascRes = await request(app).get('/api/events/search?sort=price_asc');
      expect(ascRes.status).toBe(200);
      expect(ascRes.body.data.events.map((e: { ticketPrice: number }) => e.ticketPrice)).toEqual([
        499, 799, 1500,
      ]);

      const descRes = await request(app).get('/api/events/search?sort=price_desc');
      expect(descRes.status).toBe(200);
      expect(descRes.body.data.events.map((e: { ticketPrice: number }) => e.ticketPrice)).toEqual([
        1500, 799, 499,
      ]);
    });

    it('retrieves single event details and rejects unknown or malformed ids', async () => {
      const listRes = await request(app).get('/api/events');
      const targetId = listRes.body.data.events[0].id as string;

      const detailRes = await request(app).get(`/api/events/${targetId}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.event.id).toBe(targetId);

      const missingId = new mongoose.Types.ObjectId().toString();
      const notFoundRes = await request(app).get(`/api/events/${missingId}`);
      expect(notFoundRes.status).toBe(404);

      const badIdRes = await request(app).get('/api/events/not-a-valid-id');
      expect(badIdRes.status).toBe(400);
    });
  });

  describe('Update, Add Seats & Delete (PUT, POST add-seats, DELETE)', () => {
    it('updates event details, adds seats atomically, and deletes event as admin', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'EVT-EDIT-01', totalSeats: 50, ticketPrice: 600 }));
      const eventId = createRes.body.data.event.id as string;

      const userPut = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hijacked' });
      expect(userPut.status).toBe(403);

      const updateRes = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Midnight Sessions Vol. 2', ticketPrice: 750, totalSeats: 70 });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.event).toMatchObject({
        name: 'Midnight Sessions Vol. 2',
        ticketPrice: 750,
        totalSeats: 70,
        availableSeats: 70,
      });

      const userAddSeats = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ additionalSeats: 10 });
      expect(userAddSeats.status).toBe(403);

      const badAddSeats = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 0 });
      expect(badAddSeats.status).toBe(400);

      const addSeatsRes = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ additionalSeats: 30 });
      expect(addSeatsRes.status).toBe(200);
      expect(addSeatsRes.body.data.event).toMatchObject({
        totalSeats: 100,
        availableSeats: 100,
      });

      const userDelete = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDelete.status).toBe(403);

      const delRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const getDeleted = await request(app).get(`/api/events/${eventId}`);
      expect(getDeleted.status).toBe(404);
    });

    it('rejects empty updates, direct availableSeats overrides, null dates, and reducing totalSeats below booked seats', async () => {
      const eventA = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'EVT-CAP-01', totalSeats: 10 }));
      const eventB = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'EVT-CAP-02', totalSeats: 10 }));
      const eventId = eventA.body.data.event.id as string;

      const bookRes = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      expect(bookRes.status).toBe(201);

      const emptyPut = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});
      expect(emptyPut.status).toBe(400);

      const spoofSeatsPut = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ availableSeats: 10 });
      expect(spoofSeatsPut.status).toBe(400);

      const nullDatePut = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ dateTime: null });
      expect(nullDatePut.status).toBe(400);

      const dupCodePut = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: eventB.body.data.event.eventCode });
      expect(dupCodePut.status).toBe(409);

      const shrinkTooLow = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 3 });
      expect(shrinkTooLow.status).toBe(400);
      expect(shrinkTooLow.body.error.code).toBe('INVALID_SEAT_CAPACITY');

      // Valid shrink to >= booked seats recomputes availableSeats accurately
      const shrinkValid = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 6 });
      expect(shrinkValid.status).toBe(200);
      expect(shrinkValid.body.data.event).toMatchObject({
        totalSeats: 6,
        availableSeats: 2,
      });
    });

    it('preserves seat decrements when metadata updates and unchanged-totalSeats edits race with bookings', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'EVT-RACE-META', totalSeats: 20, ticketPrice: 500 }));
      const eventId = createRes.body.data.event.id as string;

      const bookingRequests = Array.from({ length: 5 }).map(() =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 2 })
      );

      const editRequests = [
        request(app)
          .put(`/api/events/${eventId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ name: 'Midnight Sessions Updated', ticketPrice: 650, totalSeats: 20 }),
        request(app)
          .put(`/api/events/${eventId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ venue: 'High Spirits Indoor Stage, Pune' }),
      ];

      const results = await Promise.all([...bookingRequests, ...editRequests]);
      const bookings = results.slice(0, 5);
      const edits = results.slice(5);

      expect(bookings.every((r) => r.status === 201)).toBe(true);
      expect(edits.every((r) => r.status === 200)).toBe(true);

      const freshEvent = await Event.findById(eventId);
      expect(freshEvent?.totalSeats).toBe(20);
      expect(freshEvent?.availableSeats).toBe(10);
    });

    it('maintains seat conservation during concurrent capacity increases and reductions alongside bookings', async () => {
      // Scenario A: Capacity expansion racing against simultaneous bookings
      const expandRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'EVT-RACE-INC', totalSeats: 20 }));
      const expandId = expandRes.body.data.event.id as string;

      const expandOutcomes = await Promise.all([
        request(app)
          .put(`/api/events/${expandId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ totalSeats: 30, name: 'Expanded Room' }),
        ...Array.from({ length: 4 }).map(() =>
          request(app)
            .post(`/api/events/${expandId}/book`)
            .set('Authorization', `Bearer ${userToken}`)
            .send({ tickets: 3 })
        ),
      ]);

      expect(expandOutcomes[0].status).toBe(200);
      expect(expandOutcomes.slice(1).every((r) => r.status === 201)).toBe(true);

      const expandedDoc = await Event.findById(expandId);
      expect(expandedDoc?.totalSeats).toBe(30);
      expect(expandedDoc?.availableSeats).toBe(18);

      // Scenario B: Capacity shrink racing against simultaneous bookings never produces negative seats or oversell
      const shrinkRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(baseEventPayload({ eventCode: 'EVT-RACE-DEC', totalSeats: 10 }));
      const shrinkId = shrinkRes.body.data.event.id as string;

      await request(app)
        .post(`/api/events/${shrinkId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      const shrinkOutcomes = await Promise.all([
        request(app)
          .put(`/api/events/${shrinkId}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ totalSeats: 5 }),
        ...Array.from({ length: 3 }).map(() =>
          request(app)
            .post(`/api/events/${shrinkId}/book`)
            .set('Authorization', `Bearer ${userToken}`)
            .send({ tickets: 3 })
        ),
      ]);

      for (const res of shrinkOutcomes) {
        expect(res.status).toBeLessThan(500);
      }

      const finalShrinkDoc = await Event.findById(shrinkId);
      const confirmedDocs = await Booking.find({ eventId: shrinkId, status: 'confirmed' });
      const totalConfirmedTickets = confirmedDocs.reduce((sum, b) => sum + b.tickets, 0);

      expect(finalShrinkDoc).not.toBeNull();
      expect(finalShrinkDoc!.availableSeats).toBeGreaterThanOrEqual(0);
      expect(totalConfirmedTickets).toBeLessThanOrEqual(finalShrinkDoc!.totalSeats);
      expect(finalShrinkDoc!.availableSeats + totalConfirmedTickets).toBe(
        finalShrinkDoc!.totalSeats
      );
    });
  });
});
