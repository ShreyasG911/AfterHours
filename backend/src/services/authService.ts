import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loadConfig } from '../config/env';
import { toUserDto, User, type UserDto } from '../models/User';
import type { UserRole } from '../types/express';
import { AppError } from '../utils/AppError';
import type { LoginInput, RegisterInput } from '../validators/authValidator';

const BCRYPT_SALT_ROUNDS = 10;

export interface AuthResult {
  token: string;
  user: UserDto;
}

function signToken(userId: string, role: UserRole): string {
  const config = loadConfig();
  return jwt.sign({ sub: userId, role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    role: 'user',
  });

  const token = signToken(user._id.toString(), user.role);
  return {
    token,
    user: toUserDto(user),
  };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signToken(user._id.toString(), user.role);
  return {
    token,
    user: toUserDto(user),
  };
}

export async function getUserProfile(userId: string): Promise<UserDto> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
  }
  return toUserDto(user);
}
