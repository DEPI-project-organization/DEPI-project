import { Router } from 'express';
import {
  publishedHandler,
  getHandler,
  createStudentHandler,
  createOfficialHandler,
  mineHandler,
  reviewHandler,
  approveHandler,
  rejectHandler,
  statsHandler,
} from '../controllers/announcements.controller.js';
import {
  validateCreateAnnouncement,
  validateRejectAnnouncement,
} from '../validators/announcements.validators.js';
import { authenticate, requireAdmin, requireStudent } from '../middleware/auth.js';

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

router.get('/', publishedHandler);
router.get('/mine', mineHandler);
router.get('/review', requireAdmin, reviewHandler);
router.get('/stats', requireAdmin, statsHandler);
router.post('/official', requireAdmin, withValidation(validateCreateAnnouncement), createOfficialHandler);
router.get('/:id', getHandler);
router.post('/', requireStudent, withValidation(validateCreateAnnouncement), createStudentHandler);
router.patch('/:id/approve', requireAdmin, approveHandler);
router.patch('/:id/reject', requireAdmin, withValidation(validateRejectAnnouncement), rejectHandler);

export default router;
