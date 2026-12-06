import {
  listPublished,
  getAnnouncement,
  createStudentAnnouncement,
  createOfficialAnnouncement,
  listMine,
  listReview,
  approveAnnouncement,
  rejectAnnouncement,
  getAnnouncementStats,
} from '../services/announcements.service.js';
import { notifyAdmins, notifyStudents } from '../services/notifications.service.js';

export async function statsHandler(_req, res, next) {
  try {
    const stats = await getAnnouncementStats();
    return res.status(200).json({ stats });
  } catch (error) {
    return next(error);
  }
}

export async function publishedHandler(req, res, next) {
  try {
    const announcements = await listPublished({ page: req.query.page, limit: req.query.limit });
    return res.status(200).json({ announcements });
  } catch (error) {
    return next(error);
  }
}

export async function getHandler(req, res, next) {
  try {
    const announcement = await getAnnouncement(Number(req.params.id), req.user);
    return res.status(200).json({ announcement });
  } catch (error) {
    return next(error);
  }
}

export async function createStudentHandler(req, res, next) {
  try {
    const announcement = await createStudentAnnouncement(req.user, req.body);

    try {
      await notifyAdmins({
        text: `إعلان جديد بانتظار المراجعة من ${req.user.name}: ${announcement.title}`,
        link: '/admin/announcements',
      });
    } catch {
      // a failed notification must not fail the announcement itself
    }

    return res.status(201).json({ announcement });
  } catch (error) {
    return next(error);
  }
}

export async function createOfficialHandler(req, res, next) {
  try {
    const announcement = await createOfficialAnnouncement(req.user, req.body);

    try {
      await notifyStudents({
        text: `إعلان جديد من الإدارة: ${announcement.title}`,
        link: `/student/announcements/${announcement.id}`,
      });
    } catch {
      // a failed notification must not fail the announcement itself
    }

    return res.status(201).json({ announcement });
  } catch (error) {
    return next(error);
  }
}

export async function mineHandler(req, res, next) {
  try {
    const announcements = await listMine(req.user);
    return res.status(200).json({ announcements });
  } catch (error) {
    return next(error);
  }
}

export async function reviewHandler(req, res, next) {
  try {
    const announcements = await listReview({
      status: req.query.status,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.status(200).json({ announcements });
  } catch (error) {
    return next(error);
  }
}

export async function approveHandler(req, res, next) {
  try {
    const announcement = await approveAnnouncement(Number(req.params.id), req.user);
    return res.status(200).json({ announcement });
  } catch (error) {
    return next(error);
  }
}

export async function rejectHandler(req, res, next) {
  try {
    const announcement = await rejectAnnouncement(
      Number(req.params.id),
      req.body.rejectReason,
      req.user
    );
    return res.status(200).json({ announcement });
  } catch (error) {
    return next(error);
  }
}
