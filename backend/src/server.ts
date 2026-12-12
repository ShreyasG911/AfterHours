import { app } from './app';
import { connectDatabase } from './config/db';
import { loadConfig } from './config/env';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  await connectDatabase(config.mongodbUri);

  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`AFTERHOURS API listening on port ${config.port}`);
  });
}

if (require.main === module) {
  bootstrap().catch((error) => {
    // eslint-disable-next-line no-console
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}
