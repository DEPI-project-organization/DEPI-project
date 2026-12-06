import { Router } from 'express';
import { registerHandler, loginHandler, meHandler } from '../controllers/auth.controller.js';
import { validateRegister, validateLogin } from '../validators/auth.validators.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/register', authRateLimiter, (req, res, next) => {
  try {
    validateRegister(req);
  } catch (error) {
    return next(error);
  }
  return registerHandler(req, res, next);
});

router.post('/login', authRateLimiter, (req, res, next) => {
  try {
    validateLogin(req);
  } catch (error) {
    return next(error);
  }
  return loginHandler(req, res, next);
});

router.get('/me', authenticate, meHandler);

export default router;
