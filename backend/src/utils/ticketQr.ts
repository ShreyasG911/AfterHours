import crypto from 'crypto';
import QRCode from 'qrcode';
import { v4 as uuidv4, validate as isUuid } from 'uuid';
import { loadConfig } from '../config/env';
import { AppError } from './AppError';

export interface GeneratedPassData {
  ticketId: string;
  ticketNumber: number;
  qrToken: string;
  qrCodeDataUrl: string;
  checkedIn: boolean;
  checkedInAt: Date | null;
}

interface SignedQrPayload {
  t: string; // ticketId (UUID)
  r: string; // bookingReference
  e: string; // eventId
  s: string; // HMAC-SHA256 hex signature
}

function signTicketFields(
  ticketId: string,
  bookingReference: string,
  eventId: string
): string {
  const { jwtSecret } = loadConfig();
  return crypto
    .createHmac('sha256', jwtSecret)
    .update(`${ticketId}:${bookingReference}:${eventId}`)
    .digest('hex')
    .slice(0, 24);
}

export async function generateTicketPasses(
  quantity: number,
  bookingReference: string,
  eventId: string
): Promise<GeneratedPassData[]> {
  const passes: GeneratedPassData[] = [];

  for (let i = 1; i <= quantity; i += 1) {
    const ticketId = uuidv4();
    const signature = signTicketFields(ticketId, bookingReference, eventId);
    const payload: SignedQrPayload = {
      t: ticketId,
      r: bookingReference,
      e: eventId,
      s: signature,
    };
    const qrToken = JSON.stringify(payload);
    const qrCodeDataUrl = await QRCode.toDataURL(qrToken, {
      errorCorrectionLevel: 'M',
      width: 280,
      margin: 2,
      color: {
        dark: '#0B0B0C',
        light: '#FFFFFF',
      },
    });

    passes.push({
      ticketId,
      ticketNumber: i,
      qrToken,
      qrCodeDataUrl,
      checkedIn: false,
      checkedInAt: null,
    });
  }

  return passes;
}

export async function generateQrPngBuffer(qrToken: string): Promise<Buffer> {
  return QRCode.toBuffer(qrToken, {
    errorCorrectionLevel: 'M',
    width: 300,
    margin: 2,
    color: {
      dark: '#0B0B0C',
      light: '#FFFFFF',
    },
  });
}

const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';

export async function getPassQrPngBuffer(pass: {
  qrToken: string;
  qrCodeDataUrl?: string;
}): Promise<Buffer> {
  if (pass.qrCodeDataUrl && pass.qrCodeDataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
    return Buffer.from(pass.qrCodeDataUrl.slice(PNG_DATA_URL_PREFIX.length), 'base64');
  }
  return generateQrPngBuffer(pass.qrToken);
}

export function verifyQrPayload(rawPayload: string): {
  ticketId: string;
  bookingReference?: string;
  eventId?: string;
} {
  const trimmed = rawPayload.trim();
  if (!trimmed) {
    throw new AppError(400, 'INVALID_QR_TOKEN', 'Ticket QR payload or ID is required');
  }

  if (trimmed.startsWith('{')) {
    let parsed: Partial<SignedQrPayload>;
    try {
      parsed = JSON.parse(trimmed) as Partial<SignedQrPayload>;
    } catch {
      throw new AppError(400, 'INVALID_QR_TOKEN', 'Malformed ticket QR payload');
    }

    if (!parsed.t || !parsed.r || !parsed.e || !parsed.s || !isUuid(parsed.t)) {
      throw new AppError(400, 'INVALID_QR_TOKEN', 'Incomplete ticket QR payload');
    }

    const expectedSig = signTicketFields(parsed.t, parsed.r, parsed.e);
    const providedBuf = Buffer.from(parsed.s, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    if (
      providedBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new AppError(400, 'INVALID_QR_TOKEN', 'Invalid or tampered ticket QR signature');
    }

    return {
      ticketId: parsed.t,
      bookingReference: parsed.r,
      eventId: parsed.e,
    };
  }

  if (!isUuid(trimmed)) {
    throw new AppError(400, 'INVALID_QR_TOKEN', 'Invalid ticket ID or QR format');
  }

  return { ticketId: trimmed };
}
