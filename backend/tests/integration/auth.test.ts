import jwt from 'jsonwebtoken';
import request from 'supertest';
import { app } from '../../src/app';
import { loadConfig } from '../../src/config/env';
import { User } from '../../src/models/User';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../helpers/db';

describe('Authentication API (TDD)', () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  afterEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes password, and returns JWT without passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Aarav Kulkarni',
        email: 'aarav@example.com',
        password: 'StrongPassword123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user).toMatchObject({
        name: 'Aarav Kulkarni',
        email: 'aarav@example.com',
        role: 'user',
      });
      expect(res.body.data.user.id).toBeDefined();
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects duplicate email registration case-insensitively with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Aarav Kulkarni',
        email: 'aarav@example.com',
        password: 'StrongPassword123',
      });

      const dupRes = await request(app).post('/api/auth/register').send({
        name: 'Another User',
        email: 'AARAV@Example.com',
        password: 'AnotherPassword123',
      });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.success).toBe(false);
    });

    it('never allows privilege escalation via role field on public registration', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'StrongPassword123',
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('user');
    });

    it('validates input fields and rejects weak passwords or invalid emails with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'not-an-email',
        password: 'short',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Meera Joshi',
        email: 'meera@example.com',
        password: 'ValidPassword123',
      });
    });

    it('logs in with valid credentials and returns JWT and sanitized user', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'MEERA@example.com',
        password: 'ValidPassword123',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toEqual(expect.any(String));
      expect(res.body.data.user).toMatchObject({
        name: 'Meera Joshi',
        email: 'meera@example.com',
        role: 'user',
      });
      expect(res.body.data.user.passwordHash).toBeUndefined();
    });

    it('rejects wrong password with 401 and generic error message', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'meera@example.com',
        password: 'WrongPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toMatch(/invalid email or password/i);
    });

    it('rejects unregistered email with 401 and generic error message', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'ValidPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toMatch(/invalid email or password/i);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns authenticated user profile for valid Bearer token', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Rohan Deshmukh',
        email: 'rohan@example.com',
        password: 'ValidPassword123',
      });

      const token = registerRes.body.data.token as string;
      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.success).toBe(true);
      expect(meRes.body.data.user).toMatchObject({
        name: 'Rohan Deshmukh',
        email: 'rohan@example.com',
        role: 'user',
      });
    });

    it('rejects missing or invalid Bearer tokens with 401', async () => {
      const noHeader = await request(app).get('/api/auth/me');
      expect(noHeader.status).toBe(401);

      const badToken = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(badToken.status).toBe(401);
    });

    it('rejects expired JWTs and tokens belonging to deleted users with 401', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Expired Check',
        email: 'expired@example.com',
        password: 'ValidPassword123',
      });

      const userId = registerRes.body.data.user.id as string;
      const validToken = registerRes.body.data.token as string;
      const { jwtSecret } = loadConfig();

      const expiredToken = jwt.sign({ sub: userId, role: 'user' }, jwtSecret, {
        expiresIn: '-10s',
      });
      const expiredRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);

      await User.findByIdAndDelete(userId);
      const deletedUserRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${validToken}`);
      expect(deletedUserRes.status).toBe(401);
    });
  });
});
