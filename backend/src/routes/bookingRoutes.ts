import { Router } from 'express';
import { getMyBookings } from '../controllers/bookingController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.get('/me', authenticate, getMyBookings);

export default router;
