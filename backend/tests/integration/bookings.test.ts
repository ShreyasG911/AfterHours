import mongoose from 'mongoose';
import request from 'supertest';
import { app } from '../../src/app';
import { Booking } from '../../src/models/Booking';
import { Event } from '../../src/models/Event';
import { createTestUser } from '../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

const futureDate = (daysFromNow: number): Date =>
  new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);

const pastDate = (daysAgo: number): Date =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

describe('Booking, Cancellation & Concurrency API (TDD)', () => {
  let adminToken: string;
  let userToken: string;
  let secondUserToken: string;

  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    const admin = await createTestUser({ role: 'admin', email: 'admin-book@afterhours.test' });
    const user1 = await createTestUser({ role: 'user', email: 'buyer1@afterhours.test' });
    const user2 = await createTestUser({ role: 'user', email: 'buyer2@afterhours.test' });
    adminToken = admin.token;
    userToken = user1.token;
    secondUserToken = user2.token;
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  async function seedEvent(overrides: Record<string, unknown> = {}) {
    return Event.create({
      eventCode: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      name: 'Boiler Room Pune',
      description: 'Underground electronic music session.',
      venue: 'Koregaon Park Warehouse, Pune',
      city: 'Pune',
      category: 'Music',
      moods: ['Live Music', 'Nightlife'],
      dateTime: futureDate(5),
      ticketPrice: 499.5,
      totalSeats: 20,
      availableSeats: 20,
      coverImage: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80',
      ...overrides,
    });
  }

  describe('POST /api/events/:id/book', () => {
    it('requires authentication', async () => {
      const event = await seedEvent();
      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .send({ tickets: 2 });

      expect(res.status).toBe(401);
    });

    it('books tickets, calculates exact totalPrice, decreases seats, and preserves price snapshot', async () => {
      const event = await seedEvent({ ticketPrice: 19.99, totalSeats: 10, availableSeats: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.success).toBe(true);
      expect(bookRes.body.data.booking).toMatchObject({
        tickets: 3,
        ticketPriceAtBooking: 19.99,
        totalPrice: 59.97,
        status: 'confirmed',
      });
      expect(bookRes.body.data.booking.bookingReference).toMatch(/^AH-\d{2}-[A-Z0-9]+$/);

      const updatedEvent = await Event.findById(event._id);
      expect(updatedEvent?.availableSeats).toBe(7);

      // Update event ticket price afterwards and verify booking keeps ticketPriceAtBooking
      await request(app)
        .put(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99 });

      const historyRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.bookings[0].ticketPriceAtBooking).toBe(19.99);
      expect(historyRes.body.data.bookings[0].totalPrice).toBe(59.97);
    });

    it('rejects zero, negative, or fractional ticket quantities and preserves availableSeats', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 10 });

      for (const badQuantity of [0, -1, 1.5, '2']) {
        const res = await request(app)
          .post(`/api/events/${event._id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: badQuantity });

        expect(res.status).toBe(400);
      }

      const freshEvent = await Event.findById(event._id);
      expect(freshEvent?.availableSeats).toBe(10);
      expect(await Booking.countDocuments()).toBe(0);
    });

    it('rejects booking when requested tickets exceed availableSeats without reducing seats', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 3 });

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);

      const freshEvent = await Event.findById(event._id);
      expect(freshEvent?.availableSeats).toBe(3);
      expect(await Booking.countDocuments()).toBe(0);
    });

    it('rejects booking past events without reducing availableSeats', async () => {
      const pastEvent = await seedEvent({ dateTime: pastDate(1), totalSeats: 10, availableSeats: 10 });

      const res = await request(app)
        .post(`/api/events/${pastEvent._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toMatch(/past/i);

      const freshEvent = await Event.findById(pastEvent._id);
      expect(freshEvent?.availableSeats).toBe(10);
    });

    it('returns 404 when event does not exist', async () => {
      const fakeId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)
        .post(`/api/events/${fakeId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('EVENT_NOT_FOUND');
    });

    it('restores availableSeats cleanly if booking persistence fails unexpectedly', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 10 });
      jest.spyOn(Booking, 'create').mockRejectedValueOnce(new Error('Simulated DB failure'));

      const res = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(res.status).toBe(500);
      expect((await Event.findById(event._id))?.availableSeats).toBe(10);
      expect(await Booking.countDocuments({ eventId: event._id })).toBe(0);
    });
  });

  describe('GET /api/bookings/me & Trending Calculation', () => {
    it('returns only the authenticated user bookings and reflects ticketsSold in trending sort', async () => {
      const eventA = await seedEvent({ eventCode: 'EVT-TREND-A', name: 'Less Popular', dateTime: futureDate(2) });
      const eventB = await seedEvent({ eventCode: 'EVT-TREND-B', name: 'Hot Ticket', dateTime: futureDate(8) });

      await request(app)
        .post(`/api/events/${eventA._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      await request(app)
        .post(`/api/events/${eventB._id}/book`)
        .set('Authorization', `Bearer ${secondUserToken}`)
        .send({ tickets: 5 });

      const user1History = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(user1History.status).toBe(200);
      expect(user1History.body.data.bookings).toHaveLength(1);
      expect(user1History.body.data.bookings[0].tickets).toBe(1);

      const trendingRes = await request(app).get('/api/events?sort=trending');
      expect(trendingRes.status).toBe(200);
      expect(trendingRes.body.data.events[0].eventCode).toBe('EVT-TREND-B');
      expect(trendingRes.body.data.events[0].ticketsSold).toBe(5);
    });

    it('excludes cancelled bookings from trending velocity calculation', async () => {
      const eventA = await seedEvent({ eventCode: 'EVT-CAN-TREND-A', dateTime: futureDate(2) });
      const eventB = await seedEvent({ eventCode: 'EVT-CAN-TREND-B', dateTime: futureDate(4) });

      const bigBooking = await request(app)
        .post(`/api/events/${eventA._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 8 });
      await request(app)
        .post(`/api/events/${eventB._id}/book`)
        .set('Authorization', `Bearer ${secondUserToken}`)
        .send({ tickets: 3 });

      await request(app)
        .post(`/api/bookings/${bigBooking.body.data.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      const trendingRes = await request(app).get('/api/events?sort=trending');
      expect(trendingRes.status).toBe(200);
      expect(trendingRes.body.data.events[0].eventCode).toBe('EVT-CAN-TREND-B');
      expect(trendingRes.body.data.events[0].ticketsSold).toBe(3);

      const cancelledEventDto = trendingRes.body.data.events.find(
        (ev: { eventCode: string }) => ev.eventCode === 'EVT-CAN-TREND-A'
      );
      expect(cancelledEventDto.ticketsSold).toBe(0);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels own upcoming booking, restores seats, and rejects double cancellation', async () => {
      const event = await seedEvent({ totalSeats: 20, availableSeats: 20 });

      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking.id as string;

      expect((await Event.findById(event._id))?.availableSeats).toBe(16);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.booking.status).toBe('cancelled');
      expect((await Event.findById(event._id))?.availableSeats).toBe(20);

      const doubleCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(doubleCancel.status).toBe(409);
      expect((await Event.findById(event._id))?.availableSeats).toBe(20);
    });

    it('forbids cancelling another user booking with 403', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking.id as string;

      const hijackRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${secondUserToken}`);

      expect(hijackRes.status).toBe(403);
      expect((await Event.findById(event._id))?.availableSeats).toBe(8);
    });

    it('rejects cancellation once the event has started or passed', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 10, dateTime: futureDate(2) });
      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking.id as string;

      // Simulate time passing so event has started
      await Event.findByIdAndUpdate(event._id, { dateTime: pastDate(1) });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(400);
      expect((await Event.findById(event._id))?.availableSeats).toBe(8);
    });

    it('rolls back booking status when seat restoration fails mid-cancellation', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.data.booking.id as string;

      jest.spyOn(Event, 'updateOne').mockRejectedValueOnce(new Error('Simulated seat update failure'));

      const failedCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(failedCancel.status).toBe(500);
      expect((await Booking.findById(bookingId))?.status).toBe('confirmed');
      expect((await Booking.findById(bookingId))?.cancelledAt).toBeNull();
      expect((await Event.findById(event._id))?.availableSeats).toBe(7);

      // Clean retry after transient error succeeds and restores seats once
      const retryCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(retryCancel.status).toBe(200);
      expect(retryCancel.body.data.booking.status).toBe('cancelled');
      expect((await Event.findById(event._id))?.availableSeats).toBe(10);
    });

    it('cancels an upcoming booking safely when the backing event has been deleted', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.data.booking.id as string;

      await request(app)
        .delete(`/api/events/${event._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.data.booking.status).toBe('cancelled');
      expect(cancelRes.body.data.booking.event.name).toBe('Boiler Room Pune');
    });

    it('rejects malformed or missing booking IDs on cancellation', async () => {
      const malformedRes = await request(app)
        .post('/api/bookings/not-an-object-id/cancel')
        .set('Authorization', `Bearer ${userToken}`);
      expect(malformedRes.status).toBe(400);

      const missingId = new mongoose.Types.ObjectId().toString();
      const missingRes = await request(app)
        .post(`/api/bookings/${missingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(missingRes.status).toBe(404);
    });
  });

  describe('Concurrency Safety', () => {
    it('prevents overselling under simultaneous booking requests', async () => {
      const event = await seedEvent({ totalSeats: 5, availableSeats: 5 });

      const responses = await Promise.all(
        Array.from({ length: 10 }).map(() =>
          request(app)
            .post(`/api/events/${event._id}/book`)
            .set('Authorization', `Bearer ${userToken}`)
            .send({ tickets: 2 })
        )
      );

      const successes = responses.filter((r) => r.status === 201);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(successes).toHaveLength(2);
      expect(conflicts).toHaveLength(8);

      const finalEvent = await Event.findById(event._id);
      expect(finalEvent?.availableSeats).toBe(1);
      expect(await Booking.countDocuments({ eventId: event._id, status: 'confirmed' })).toBe(2);
    });

    it('prevents double seat restoration under simultaneous cancellation requests', async () => {
      const event = await seedEvent({ totalSeats: 10, availableSeats: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event._id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.data.booking.id as string;

      const responses = await Promise.all(
        Array.from({ length: 5 }).map(() =>
          request(app)
            .post(`/api/bookings/${bookingId}/cancel`)
            .set('Authorization', `Bearer ${userToken}`)
        )
      );

      const successes = responses.filter((r) => r.status === 200);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(4);

      const finalEvent = await Event.findById(event._id);
      expect(finalEvent?.availableSeats).toBe(10);
    });
  });
});
