import { Router } from 'express';
import {
  cancelBooking,
  downloadTicketPdf,
  getMyBookings,
  resendTicketEmail,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/auth';
import { validateObjectIdParam } from '../middleware/validate';

const router = Router();

router.get('/me', authenticate, getMyBookings);
router.get('/:id/ticket-pdf', authenticate, validateObjectIdParam('id'), downloadTicketPdf);
router.post('/:id/resend-email', authenticate, validateObjectIdParam('id'), resendTicketEmail);
router.post('/:id/cancel', authenticate, validateObjectIdParam('id'), cancelBooking);

export default router;
