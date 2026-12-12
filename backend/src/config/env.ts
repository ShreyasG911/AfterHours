import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  mongodbUri: string;
  mongodbTransactions: boolean;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigins: string[];
}

function resolveNodeEnv(): 'development' | 'test' | 'production' {
  const raw = process.env.NODE_ENV;
  if (raw === 'production' || raw === 'test') {
    return raw;
  }
  return 'development';
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadConfig(): AppConfig {
  const nodeEnv = resolveNodeEnv();
  const isTest = nodeEnv === 'test';

  const jwtSecret = isTest
    ? process.env.JWT_SECRET?.trim() || 'jest-ephemeral-test-secret-do-not-use-in-prod'
    : requireEnv('JWT_SECRET');

  const mongodbUri = isTest
    ? process.env.MONGODB_URI?.trim() || 'mongodb://127.0.0.1:27017/afterhours_test'
    : requireEnv('MONGODB_URI');

  const corsRaw = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const corsOrigins = corsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return {
    nodeEnv,
    port: Number(process.env.PORT) || 5000,
    mongodbUri,
    mongodbTransactions: process.env.MONGODB_TRANSACTIONS === 'true',
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    corsOrigins,
  };
}
