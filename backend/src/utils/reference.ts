import crypto from 'crypto';

/**
 * Generates an uppercase, human-readable booking reference such as AH-26-9F3C1A.
 */
export function generateBookingReference(): string {
  const yearSuffix = new Date().getFullYear().toString().slice(-2);
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `AH-${yearSuffix}-${randomHex}`;
}
