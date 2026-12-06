export const REPORT_STATUSES = {
  new: { label: 'جديد', tone: 'info' },
  in_progress: { label: 'قيد التنفيذ', tone: 'warning' },
  done: { label: 'تمت', tone: 'success' },
  rejected: { label: 'مرفوض', tone: 'danger' },
};

export const RESERVATION_STATUSES = {
  pending: { label: 'قيد المراجعة', tone: 'warning' },
  approved: { label: 'تمت الموافقة', tone: 'success' },
  rejected: { label: 'مرفوض', tone: 'danger' },
  cancelled: { label: 'ملغي', tone: 'info' },
};

export const BOOKING_REQUEST_STATUSES = {
  pending: { label: 'بانتظار المراجعة', tone: 'warning' },
  approved: { label: 'مقبول', tone: 'success' },
  rejected: { label: 'مرفوض', tone: 'danger' },
  cancelled: { label: 'ملغي', tone: 'info' },
};

export const ANNOUNCEMENT_TYPES = {
  event: { label: 'فعالية', tone: 'info' },
  decision: { label: 'قرار', tone: 'warning' },
  lost: { label: 'مفقود', tone: 'danger' },
  found: { label: 'تم التغطية', tone: 'success' },
  temporary: { label: 'مؤقتة', tone: 'info' },
};

export const FAULT_TYPES = ['كهرباء', 'تكييف', 'أثاث', 'إنترنت', 'أخرى'];

export const FAULT_TYPE_TO_API = {
  كهرباء: 'electricity',
  تكييف: 'ac',
  أثاث: 'furniture',
  إنترنت: 'internet',
  أخرى: 'other',
};

export const API_TO_FAULT_TYPE = {
  electricity: 'كهرباء',
  ac: 'تكييف',
  furniture: 'أثاث',
  internet: 'إنترنت',
  other: 'أخرى',
};

export const REPORT_STATUS_FILTER_TO_API = {
  الكل: 'all',
  جديد: 'new',
  'قيد التنفيذ': 'in_progress',
  تمت: 'done',
  مرفوض: 'rejected',
};

export const ANNOUNCEMENT_FILTERS = ['الكل', 'فعاليات وقرارات', 'مفقودات', 'تم التغطية'];

export const ANNOUNCEMENT_FILTER_TO_KINDS = {
  الكل: null,
  'فعاليات وقرارات': ['event', 'decision'],
  مفقودات: ['lost'],
  'تم التغطية': ['found'],
};

export const REPORT_STATUS_FILTERS = ['الكل', 'جديد', 'قيد التنفيذ', 'تمت', 'مرفوض'];

export const ANNOUNCEMENT_REVIEW_FILTERS = ['الكل', 'بانتظار المراجعة', 'منشور', 'مرفوض'];

export const ANNOUNCEMENT_REVIEW_FILTER_TO_API = {
  الكل: 'all',
  'بانتظار المراجعة': 'pending',
  منشور: 'approved',
  مرفوض: 'rejected',
};

export const ANNOUNCEMENT_REVIEW_STATUSES = {
  pending: { label: 'بانتظار المراجعة', tone: 'warning' },
  approved: { label: 'منشور', tone: 'success' },
  rejected: { label: 'مرفوض', tone: 'danger' },
};

export const STUDENT_ANNOUNCEMENT_TYPES = ['فعالية', 'قرار', 'مفقود', 'تم التغطية'];

export const STUDENT_ANNOUNCEMENT_TYPE_TO_API = {
  فعالية: 'event',
  قرار: 'decision',
  مفقود: 'lost',
  'تم التغطية': 'found',
};

export const OFFICIAL_ANNOUNCEMENT_TYPES = ['فعالية', 'قرار'];

export const OFFICIAL_ANNOUNCEMENT_TYPE_TO_API = {
  فعالية: 'event',
  قرار: 'decision',
};

export const RESERVATION_STATUS_FILTERS = ['الكل', 'قيد المراجعة', 'تمت الموافقة', 'مرفوض', 'ملغي'];

export const RESERVATION_STATUS_FILTER_TO_API = {
  الكل: 'all',
  'قيد المراجعة': 'pending',
  'تمت الموافقة': 'approved',
  مرفوض: 'rejected',
  ملغي: 'cancelled',
};
