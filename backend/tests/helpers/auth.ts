import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../../src/config/env';
import { User, type UserDocument } from '../../src/models/User';
import type { UserRole } from '../../src/types/express';

interface CreateTestUserOptions {
  name?: string;
  email?: string;
  password?: string;
  role?: UserRole;
}

export async function createTestUser(options: CreateTestUserOptions = {}): Promise<{
  user: UserDocument;
  token: string;
}> {
  const config = loadConfig();
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const passwordHash = await bcrypt.hash(options.password || 'Password123!', 10);

  const user = await User.create({
    name: options.name || 'Test Listener',
    email: options.email || `user-${unique}@example.com`,
    passwordHash,
    role: options.role || 'user',
  });

  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: '1d',
  });

  return { user, token };
}
