import { Outlet } from 'react-router-dom';
import DashboardShell from './DashboardShell';

const ADMIN_NAV_ITEMS = [
  { to: '/admin', label: 'لوحة التحكم', end: true },
  { to: '/admin/reports', label: 'البلاغات' },
  { to: '/admin/bookings', label: 'حجز القاعات' },
  { to: '/admin/announcements', label: 'الإعلانات' },
  { to: '/admin/profile', label: 'الملف الشخصي' },
];

export default function AdminLayout() {
  return (
    <DashboardShell
      theme="admin"
      sidebarTitle="قسم المسؤولين"
      sidebarSubtitle="بوابة خدمات الجامعة"
      navItems={ADMIN_NAV_ITEMS}
    >
      <Outlet />
    </DashboardShell>
  );
}
