import { Router } from 'express';
import { bookings, overview } from '../controllers/adminController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/overview', overview);
router.get('/bookings', bookings);

export default router;
