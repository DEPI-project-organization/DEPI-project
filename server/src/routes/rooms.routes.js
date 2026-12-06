import { Router } from 'express';
import { roomsHandler, slotsHandler } from '../controllers/bookings.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', roomsHandler);
router.get('/slots', slotsHandler);

export default router;
