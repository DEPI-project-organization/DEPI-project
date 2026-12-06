import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import notificationsRoutes from './notifications.routes.js';
import reportsRoutes from './reports.routes.js';
import roomsRoutes from './rooms.routes.js';
import bookingsRoutes from './bookings.routes.js';
import announcementsRoutes from './announcements.routes.js';
import profileRoutes from './profile.routes.js';

const router = Router();

router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/reports', reportsRoutes);
router.use('/rooms', roomsRoutes);
router.use('/bookings', bookingsRoutes);
router.use('/announcements', announcementsRoutes);
router.use('/profile', profileRoutes);

export default router;
