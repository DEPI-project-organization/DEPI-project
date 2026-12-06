import {
  listNotifications,
  unreadCount,
  markAsRead,
  markAllAsRead,
} from '../services/notifications.service.js';
import ApiError from '../utils/ApiError.js';

export async function listHandler(req, res, next) {
  try {
    const notifications = await listNotifications(req.user.id);
    return res.status(200).json({ notifications });
  } catch (error) {
    return next(error);
  }
}

export async function unreadCountHandler(req, res, next) {
  try {
    const count = await unreadCount(req.user.id);
    return res.status(200).json({ count });
  } catch (error) {
    return next(error);
  }
}

export async function markReadHandler(req, res, next) {
  try {
    const updated = await markAsRead(req.user.id, Number(req.params.id));
    if (!updated) {
      throw new ApiError(404, 'الإشعار غير موجود');
    }
    return res.status(200).json({ message: 'تم تحديد الإشعار كمقروء' });
  } catch (error) {
    return next(error);
  }
}

export async function markAllReadHandler(req, res, next) {
  try {
    await markAllAsRead(req.user.id);
    return res.status(200).json({ message: 'تم تحديد جميع الإشعارات كمقروءة' });
  } catch (error) {
    return next(error);
  }
}
