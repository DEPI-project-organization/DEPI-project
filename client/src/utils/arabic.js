export function formatReportsCount(count) {
  if (count === 0) return 'لا توجد بلاغات';
  if (count === 1) return 'بلاغ واحد';
  if (count === 2) return 'بلاغان';
  if (count >= 3 && count <= 10) return `${count} بلاغات`;
  return `${count} بلاغً`;
}

export const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];

export function weekdayOf(dateValue) {
  if (!dateValue) return '';
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return ARABIC_WEEKDAYS[date.getDay()];
}

export function formatDateOnly(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
