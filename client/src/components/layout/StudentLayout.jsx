import { Outlet } from 'react-router-dom';
import DashboardShell from './DashboardShell';

const STUDENT_NAV_ITEMS = [
  { to: '/student', label: 'الرئيسية', end: true },
  { to: '/student/reports', label: 'بلاغاتي' },
  { to: '/student/booking', label: 'حجز قاعة' },
  { to: '/student/announcements', label: 'الإعلانات' },
  { to: '/student/profile', label: 'الملف الشخصي' },
];

export default function StudentLayout() {
  return (
    <DashboardShell
      theme="student"
      sidebarTitle="قسم الطالب"
      sidebarSubtitle="بوابة خدمات الجامعة"
      navItems={STUDENT_NAV_ITEMS}
    >
      <Outlet />
    </DashboardShell>
  );
}
