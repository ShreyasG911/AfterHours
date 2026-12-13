import { z } from 'zod';

export const bookEventSchema = z.object({
  tickets: z
    .number({
      required_error: 'Ticket quantity is required',
      invalid_type_error: 'Ticket quantity must be a whole number',
    })
    .int('Ticket quantity must be a whole number')
    .min(1, 'Ticket quantity must be at least 1'),
});

export const verifyTicketSchema = z.object({
  qrPayload: z
    .string({ required_error: 'qrPayload is required' })
    .trim()
    .min(1, 'QR payload or Ticket UUID is required'),
});

export type BookEventInput = z.infer<typeof bookEventSchema>;
export type VerifyTicketInput = z.infer<typeof verifyTicketSchema>;
