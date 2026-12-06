import { Router } from 'express';
import {
  getHandler,
  updateHandler,
  changePasswordHandler,
} from '../controllers/profile.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', getHandler);
router.patch('/', updateHandler);
router.post('/change-password', changePasswordHandler);

export default router;
