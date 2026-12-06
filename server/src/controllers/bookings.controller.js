import {
  listRooms,
  getAvailableSlots,
  createBooking,
  listBookings,
  getBooking,
  approveBooking,
  rejectBooking,
  cancelBooking,
  getBookingStats,
} from '../services/bookings.service.js';
import { notifyAdmins } from '../services/notifications.service.js';

export async function statsHandler(_req, res, next) {
  try {
    const stats = await getBookingStats();
    return res.status(200).json({ stats });
  } catch (error) {
    return next(error);
  }
}

export async function roomsHandler(_req, res, next) {
  try {
    const rooms = await listRooms();
    return res.status(200).json({ rooms });
  } catch (error) {
    return next(error);
  }
}

export async function slotsHandler(req, res, next) {
  try {
    const roomId = Number(req.query.roomId);
    const { date } = req.query;

    if (!Number.isInteger(roomId) || !date) {
      return res.status(400).json({ message: 'الرجاء تحديد القاعة والتاريخ' });
    }

    const slots = await getAvailableSlots(roomId, date);
    return res.status(200).json({ slots });
  } catch (error) {
    return next(error);
  }
}

export async function createHandler(req, res, next) {
  try {
    const booking = await createBooking(req.user, req.body);

    try {
      await notifyAdmins({
        text: `حجز جديد من ${req.user.name} لقاعة ${booking.roomName} يوم ${booking.date}`,
        link: '/admin/bookings',
      });
    } catch {
      // a failed notification must not fail the booking itself
    }

    return res.status(201).json({ booking });
  } catch (error) {
    return next(error);
  }
}

export async function listHandler(req, res, next) {
  try {
    const bookings = await listBookings(req.user, {
      status: req.query.status,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.status(200).json({ bookings });
  } catch (error) {
    return next(error);
  }
}

export async function getHandler(req, res, next) {
  try {
    const booking = await getBooking(Number(req.params.id), req.user);
    return res.status(200).json({ booking });
  } catch (error) {
    return next(error);
  }
}

export async function approveHandler(req, res, next) {
  try {
    const booking = await approveBooking(Number(req.params.id), req.user);
    return res.status(200).json({ booking });
  } catch (error) {
    return next(error);
  }
}

export async function rejectHandler(req, res, next) {
  try {
    const booking = await rejectBooking(Number(req.params.id), req.body.rejectReason, req.user);
    return res.status(200).json({ booking });
  } catch (error) {
    return next(error);
  }
}

export async function cancelHandler(req, res, next) {
  try {
    await cancelBooking(Number(req.params.id), req.user);

    if (req.user.role === 'student') {
      try {
        await notifyAdmins({
          text: `قام ${req.user.name} بإلغاء حجز`,
          link: '/admin/bookings',
        });
      } catch {
        // a failed notification must not fail the cancellation itself
      }
    }

    return res.status(200).json({ message: 'تم إلغاء الحجز' });
  } catch (error) {
    return next(error);
  }
}
