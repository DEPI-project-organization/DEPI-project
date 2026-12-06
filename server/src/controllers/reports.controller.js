import {
  listReports,
  getReport,
  createReport,
  updateReportStatus,
  listComments,
  addComment,
  addRating,
  getReportStats,
} from '../services/reports.service.js';
import { query } from '../config/database.js';
import { createNotification, notifyAdmins } from '../services/notifications.service.js';

export async function createHandler(req, res, next) {
  try {
    const report = await createReport(req.user, req.body, req.file);

    try {
      await notifyAdmins({
        text: `بلاغ جديد من ${req.user.name}: ${report.location}`,
        link: `/admin/reports/${report.id}`,
      });
    } catch {
      // a failed notification must not fail the report itself
    }

    return res.status(201).json({ report });
  } catch (error) {
    return next(error);
  }
}

export async function statsHandler(_req, res, next) {
  try {
    const stats = await getReportStats();
    return res.status(200).json({ stats });
  } catch (error) {
    return next(error);
  }
}

export async function listHandler(req, res, next) {
  try {
    const { reports, total } = await listReports(req.user, {
      status: req.query.status,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.status(200).json({ reports, total });
  } catch (error) {
    return next(error);
  }
}

export async function getHandler(req, res, next) {
  try {
    const report = await getReport(Number(req.params.id), req.user);
    return res.status(200).json({ report });
  } catch (error) {
    return next(error);
  }
}

export async function statusHandler(req, res, next) {
  try {
    const report = await updateReportStatus(Number(req.params.id), req.body, req.user);
    return res.status(200).json({ report });
  } catch (error) {
    return next(error);
  }
}

export async function commentsListHandler(req, res, next) {
  try {
    const comments = await listComments(Number(req.params.id), req.user);
    return res.status(200).json({ comments });
  } catch (error) {
    return next(error);
  }
}

export async function commentCreateHandler(req, res, next) {
  try {
    const reportId = Number(req.params.id);
    const comment = await addComment(reportId, req.user, req.body.text);
    const report = await getReport(reportId, req.user);

    try {
      if (req.user.role === 'admin') {
        await createNotification(
          { query },
          {
            userId: report.userId,
            text: `رد جديد من الإدارة على بلاغك (${report.location})`,
            link: `/student/reports/${reportId}`,
          }
        );
      } else {
        await notifyAdmins({
          text: `تعليق جديد من ${req.user.name} على بلاغ (${report.location})`,
          link: `/admin/reports/${reportId}`,
        });
      }
    } catch {
      // a failed notification must not fail the comment itself
    }

    return res.status(201).json({ comment });
  } catch (error) {
    return next(error);
  }
}

export async function ratingHandler(req, res, next) {
  try {
    const reportId = Number(req.params.id);
    const rating = await addRating(reportId, req.user, req.body);
    const report = await getReport(reportId, req.user);

    try {
      await notifyAdmins({
        text: `تقييم جديد من ${req.user.name} على بلاغ (${report.location}): ${rating.stars}/5`,
        link: `/admin/reports/${reportId}`,
      });
    } catch {
      // a failed notification must not fail the rating itself
    }

    return res.status(201).json({ rating });
  } catch (error) {
    return next(error);
  }
}
