import request from 'supertest';
import { app } from '../../src/app';
import { Event } from '../../src/models/Event';
import { createTestUser } from '../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

const futureDate = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

describe('Admin Overview & Bookings API (TDD)', () => {
  let adminToken: string;
  let userToken: string;

  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    const admin = await createTestUser({ role: 'admin', email: 'admin-ops@afterhours.test' });
    const user = await createTestUser({
      role: 'user',
      name: 'Kabir Mehta',
      email: 'kabir@afterhours.test',
    });
    adminToken = admin.token;
    userToken = user.token;
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it('forbids non-admin users from accessing admin overview and bookings', async () => {
    const unauth = await request(app).get('/api/admin/overview');
    expect(unauth.status).toBe(401);

    const userOverview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userOverview.status).toBe(403);

    const userBookings = await request(app)
      .get('/api/admin/bookings')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userBookings.status).toBe(403);
  });

  it('aggregates accurate overview metrics and lists bookings with sanitized user info', async () => {
    const event1 = await Event.create({
      eventCode: 'EVT-ADM-01',
      name: 'Synth Night',
      description: 'Live electronic modular performance.',
      venue: 'antiSOCIAL, Mumbai',
      city: 'Mumbai',
      category: 'Music',
      moods: ['Live Music', 'Nightlife'],
      dateTime: futureDate(4),
      ticketPrice: 1000,
      totalSeats: 50,
      availableSeats: 50,
      coverImage: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    });

    const event2 = await Event.create({
      eventCode: 'EVT-ADM-02',
      name: 'Founders & Builders',
      description: 'Evening engineering roundtable in Pune.',
      venue: 'WeWork Futura, Pune',
      city: 'Pune',
      category: 'Business',
      moods: ['For the Creators'],
      dateTime: futureDate(9),
      ticketPrice: 500,
      totalSeats: 30,
      availableSeats: 30,
      coverImage: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    });

    const b1 = await request(app)
      .post(`/api/events/${event1._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    const b2 = await request(app)
      .post(`/api/events/${event2._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    // Cancel second booking so overview excludes cancelled revenue/ticketsSold
    await request(app)
      .post(`/api/bookings/${b2.body.data.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    const overviewRes = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.overview).toEqual({
      totalEvents: 2,
      upcomingEvents: 2,
      totalBookings: 1,
      cancelledBookings: 1,
      ticketsSold: 3,
      totalAvailableSeats: 77,
      totalCapacitySeats: 80,
      grossRevenue: 3000,
    });

    const bookingsRes = await request(app)
      .get('/api/admin/bookings')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(bookingsRes.status).toBe(200);
    expect(bookingsRes.body.data.bookings).toHaveLength(2);
    expect(bookingsRes.body.data.bookings[0].user).toMatchObject({
      name: 'Kabir Mehta',
      email: 'kabir@afterhours.test',
    });
    expect(bookingsRes.body.data.bookings[0].user.passwordHash).toBeUndefined();
    expect(bookingsRes.body.data.bookings[0].passes).toHaveLength(2);
    expect(bookingsRes.body.data.bookings[0].passes[0]).toMatchObject({
      ticketNumber: 1,
      checkedIn: false,
    });
    expect(bookingsRes.body.data.bookings[0].passes[0].qrCodeDataUrl).toBeUndefined();
    expect(bookingsRes.body.data.bookings[0].passes[0].qrToken).toBeUndefined();
    expect(b1.status).toBe(201);
  });
});
