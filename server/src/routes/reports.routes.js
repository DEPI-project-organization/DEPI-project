import { Router } from 'express';
import {
  createHandler,
  listHandler,
  getHandler,
  statusHandler,
  commentsListHandler,
  commentCreateHandler,
  ratingHandler,
  statsHandler,
} from '../controllers/reports.controller.js';
import {
  validateCreateReport,
  validateStatusUpdate,
  validateComment,
  validateRating,
} from '../validators/reports.validators.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { uploadReportImage, saveReportImage } from '../middleware/upload.js';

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

router.post(
  '/',
  uploadReportImage,
  withValidation(validateCreateReport),
  saveReportImage,
  createHandler
);
router.get('/', listHandler);
router.get('/stats', requireAdmin, statsHandler);
router.get('/:id', getHandler);
router.patch('/:id/status', requireAdmin, withValidation(validateStatusUpdate), statusHandler);
router.get('/:id/comments', commentsListHandler);
router.post('/:id/comments', withValidation(validateComment), commentCreateHandler);
router.post('/:id/rating', withValidation(validateRating), ratingHandler);

export default router;
