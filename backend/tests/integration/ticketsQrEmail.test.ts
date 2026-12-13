import request from 'supertest';
import { validate as isUuid } from 'uuid';
import { app } from '../../src/app';
import { Event } from '../../src/models/Event';
import { createTestUser } from '../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

const futureDate = (daysFromNow: number): Date =>
  new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);

describe('Unique Ticket UUIDs, QR Codes, PDF & Email Attachments (TDD)', () => {
  let adminToken: string;
  let userToken: string;
  let secondUserToken: string;
  let userEmail: string;

  beforeAll(async () => {
    await connectTestDb();
  });

  beforeEach(async () => {
    const admin = await createTestUser({ role: 'admin', email: 'admin-qr@afterhours.test' });
    const user1 = await createTestUser({
      role: 'user',
      name: 'Riya Sharma',
      email: 'riya@afterhours.test',
    });
    const user2 = await createTestUser({ role: 'user', email: 'other@afterhours.test' });
    adminToken = admin.token;
    userToken = user1.token;
    secondUserToken = user2.token;
    userEmail = user1.user.email;
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  async function seedEvent() {
    return Event.create({
      eventCode: `EVT-QR-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      name: 'Vinyl & Modular Live',
      description: 'Four hours of live electronic hardware sets.',
      venue: 'High Spirits Courtyard, Pune',
      city: 'Pune',
      category: 'Music',
      moods: ['Live Music', 'Nightlife'],
      dateTime: futureDate(6),
      ticketPrice: 1200,
      totalSeats: 50,
      availableSeats: 50,
      coverImage: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80',
    });
  }

  it('generates a distinct UUID and unique QR code for every ticket in a booking and records email delivery', async () => {
    const event = await seedEvent();

    const res = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    const { booking } = res.body.data;

    expect(booking.passes).toHaveLength(3);
    const ticketIds = booking.passes.map((p: { ticketId: string }) => p.ticketId);
    const qrUrls = booking.passes.map((p: { qrCodeDataUrl: string }) => p.qrCodeDataUrl);

    for (const pass of booking.passes) {
      expect(isUuid(pass.ticketId)).toBe(true);
      expect(pass.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(pass.qrToken).toEqual(expect.any(String));
      expect(pass.checkedIn).toBe(false);
    }

    expect(new Set(ticketIds).size).toBe(3);
    expect(new Set(qrUrls).size).toBe(3);

    expect(booking.emailDelivery).toMatchObject({
      recipient: userEmail,
      status: expect.stringMatching(/^(sent|preview)$/),
      attachmentCount: 4, // 1 PDF e-ticket + 3 individual PNG QR passes
    });
  });

  it('builds MIME email with attached PDF e-ticket and one unique PNG QR attachment per ticket', async () => {
    // Dynamic import inside test so RED phase fails cleanly until emailService exists
    const { buildTicketEmailPayload } = await import('../../src/services/emailService');
    const event = await seedEvent();

    const bookRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(bookRes.status).toBe(201);
    const booking = bookRes.body.data.booking;
    const mailOptions = await buildTicketEmailPayload({
      recipientName: 'Riya Sharma',
      recipientEmail: userEmail,
      booking,
    });

    expect(mailOptions.to).toBe(userEmail);
    expect(mailOptions.subject).toContain(booking.bookingReference);
    expect(mailOptions.html).toContain(booking.passes[0].ticketId);
    expect(mailOptions.html).toContain(booking.passes[1].ticketId);

    const attachments = mailOptions.attachments || [];
    expect(attachments).toHaveLength(3); // 1 PDF + 2 unique QR PNGs

    const pdfAttachment = attachments.find(
      (a) => typeof a.filename === 'string' && a.filename.endsWith('.pdf')
    );
    expect(pdfAttachment).toBeDefined();
    expect(Buffer.isBuffer(pdfAttachment?.content)).toBe(true);
    expect((pdfAttachment?.content as Buffer).subarray(0, 4).toString('utf8')).toBe('%PDF');

    const pngAttachments = attachments.filter(
      (a) => typeof a.filename === 'string' && a.filename.endsWith('.png')
    );
    expect(pngAttachments).toHaveLength(2);
    for (const png of pngAttachments) {
      const buf = png.content as Buffer;
      // PNG signature bytes: 89 50 4E 47
      expect(buf[0]).toBe(0x89);
      expect(buf[1]).toBe(0x50);
      expect(buf[2]).toBe(0x4e);
      expect(buf[3]).toBe(0x47);
    }
  });

  it('streams downloadable PDF ticket pass only to booking owner and supports resending email', async () => {
    const event = await seedEvent();
    const bookRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const bookingId = bookRes.body.data.booking.id as string;

    const forbiddenPdf = await request(app)
      .get(`/api/bookings/${bookingId}/ticket-pdf`)
      .set('Authorization', `Bearer ${secondUserToken}`);
    expect(forbiddenPdf.status).toBe(403);

    const pdfRes = await request(app)
      .get(`/api/bookings/${bookingId}/ticket-pdf`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toMatch(/application\/pdf/);
    expect(Buffer.isBuffer(pdfRes.body)).toBe(true);
    expect(pdfRes.body.subarray(0, 4).toString('utf8')).toBe('%PDF');

    const resendRes = await request(app)
      .post(`/api/bookings/${bookingId}/resend-email`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(resendRes.status).toBe(200);
    expect(resendRes.body.data.emailDelivery.recipient).toBe(userEmail);
  });

  it('verifies unique QR token at gate check-in, prevents reuse, rejects cancelled and tampered tokens', async () => {
    const event = await seedEvent();
    const bookRes = await request(app)
      .post(`/api/events/${event._id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const booking = bookRes.body.data.booking;
    const firstPass = booking.passes[0];
    const secondPass = booking.passes[1];

    // Standard user cannot operate gate scanner
    const userScan = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ qrPayload: firstPass.qrToken });
    expect(userScan.status).toBe(403);

    // First scan succeeds
    const validScan = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ qrPayload: firstPass.qrToken });
    expect(validScan.status).toBe(200);
    expect(validScan.body.data.valid).toBe(true);
    expect(validScan.body.data.pass.ticketId).toBe(firstPass.ticketId);
    expect(validScan.body.data.pass.checkedIn).toBe(true);

    // Duplicate scan of same ticket rejected
    const duplicateScan = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ qrPayload: firstPass.qrToken });
    expect(duplicateScan.status).toBe(409);

    // Tampered QR payload rejected
    const tampered = JSON.stringify({
      ...JSON.parse(secondPass.qrToken),
      s: '0000000000000000',
    });
    const tamperedScan = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ qrPayload: tampered });
    expect(tamperedScan.status).toBe(400);

    // Cancel booking -> remaining unused ticket is rejected on scan
    await request(app)
      .post(`/api/bookings/${booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    const cancelledScan = await request(app)
      .post('/api/admin/tickets/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ qrPayload: secondPass.qrToken });
    expect(cancelledScan.status).toBe(409);
  });
});
