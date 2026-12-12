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

export type BookEventInput = z.infer<typeof bookEventSchema>;
