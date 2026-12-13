import { Router } from 'express';
import { bookings, overview, verifyTicket } from '../controllers/adminController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { verifyTicketSchema } from '../validators/bookingValidator';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/overview', overview);
router.get('/bookings', bookings);
router.post('/tickets/verify', validateBody(verifyTicketSchema), verifyTicket);

export default router;
