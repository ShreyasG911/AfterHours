import request from 'supertest';
import { app } from '../src/app';

describe('Backend initialization health smoke check', () => {
  it('GET /api/health returns 200 ok', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        service: 'afterhours-api',
        database: 'disconnected',
      },
    });
  });

  it('returns 404 JSON envelope for unknown routes', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Requested endpoint does not exist',
      },
    });
  });
});
