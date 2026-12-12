import { Router } from 'express';
import { bookEvent } from '../controllers/bookingController';
import {
  addSeats,
  create,
  getById,
  list,
  remove,
  search,
  update,
} from '../controllers/eventController';
import { authenticate, requireAdmin } from '../middleware/auth';
import {
  validateBody,
  validateObjectIdParam,
  validateQuery,
} from '../middleware/validate';
import { bookEventSchema } from '../validators/bookingValidator';
import {
  addSeatsSchema,
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidator';

const router = Router();

// Register /search strictly before /:id so "search" is never parsed as an ObjectId
router.get('/search', validateQuery(searchEventsQuerySchema), search);
router.get('/', list);
router.get('/:id', validateObjectIdParam('id'), getById);

router.post('/', authenticate, requireAdmin, validateBody(createEventSchema), create);
router.put(
  '/:id',
  authenticate,
  requireAdmin,
  validateObjectIdParam('id'),
  validateBody(updateEventSchema),
  update
);
router.delete('/:id', authenticate, requireAdmin, validateObjectIdParam('id'), remove);
router.post(
  '/:id/add-seats',
  authenticate,
  requireAdmin,
  validateObjectIdParam('id'),
  validateBody(addSeatsSchema),
  addSeats
);

router.post(
  '/:id/book',
  authenticate,
  validateObjectIdParam('id'),
  validateBody(bookEventSchema),
  bookEvent
);

export default router;
