import { Router } from 'express';
import {
  roomsHandler,
  slotsHandler,
  createHandler,
  listHandler,
  getHandler,
  approveHandler,
  rejectHandler,
  cancelHandler,
  statsHandler,
} from '../controllers/bookings.controller.js';
import {
  validateCreateBooking,
  validateRejectBooking,
} from '../validators/bookings.validators.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

function withValidation(validator) {
  return (req, res, next) => {
    try {
      validator(req);
    } catch (error) {
      return next(error);
    }
    return next();
  };
}

router.get('/rooms', roomsHandler);
router.get('/slots', slotsHandler);
router.post('/', withValidation(validateCreateBooking), createHandler);
router.get('/', listHandler);
router.get('/stats', requireAdmin, statsHandler);
router.get('/:id', getHandler);
router.patch('/:id/approve', requireAdmin, approveHandler);
router.patch('/:id/reject', requireAdmin, withValidation(validateRejectBooking), rejectHandler);
router.delete('/:id', cancelHandler);

export default router;
