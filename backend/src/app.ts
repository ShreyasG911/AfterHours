import cors from 'cors';
import express, { type Application, type Request, type Response } from 'express';
import helmet from 'helmet';

export function createApp(): Application {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'afterhours-api',
      },
    });
  });

  return app;
}

export const app = createApp();
export default app;
