import mongoose, { type ClientSession } from 'mongoose';
import { loadConfig } from '../config/env';

/**
 * Runs database work inside a MongoDB transaction when MONGODB_TRANSACTIONS=true,
 * otherwise executes directly against standalone MongoDB using atomic single-document predicates.
 */
export async function withOptionalTransaction<T>(
  work: (session: ClientSession | null) => Promise<T>
): Promise<T> {
  const { mongodbTransactions } = loadConfig();
  if (!mongodbTransactions) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
