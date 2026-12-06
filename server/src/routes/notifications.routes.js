import { Router } from 'express';
import {
  listHandler,
  unreadCountHandler,
  markReadHandler,
  markAllReadHandler,
} from '../controllers/notifications.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', listHandler);
router.get('/unread-count', unreadCountHandler);
router.patch('/read-all', markAllReadHandler);
router.patch('/:id/read', markReadHandler);

export default router;
