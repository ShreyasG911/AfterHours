import { Router } from 'express';
import { cancelBooking, getMyBookings } from '../controllers/bookingController';
import { authenticate } from '../middleware/auth';
import { validateObjectIdParam } from '../middleware/validate';

const router = Router();

router.get('/me', authenticate, getMyBookings);
router.post('/:id/cancel', authenticate, validateObjectIdParam('id'), cancelBooking);

export default router;
