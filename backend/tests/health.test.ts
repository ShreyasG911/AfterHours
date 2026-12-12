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
      },
    });
  });
});
