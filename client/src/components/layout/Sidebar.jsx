

import { useEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import ThemeToggle from '../ui/ThemeToggle';

const LANDING_ITEM = { to: '/landing', label: 'الصفحة التعريفية' };

export default function Sidebar({ title, subtitle, items, open, onClose, onLogout }) {
  const asideRef = useRef(null);
  const location = useLocation();
  const navItems = [...items, LANDING_ITEM];

 
  useEffect(() => {
    const host = asideRef.current?.closest('[data-theme]');
    const theme =
      host?.getAttribute('data-theme') ||
      (location.pathname.startsWith('/admin') ? 'admin' : 'student');
    document.documentElement.setAttribute('data-theme', theme);
  }, [location.pathname]);

  return (
    <aside
      ref={asideRef}
      className={`fixed inset-y-0 right-0 z-50 flex w-64 flex-col bg-sidebar px-4 py-8 text-sidebar-text transition-transform duration-300 ease-out md:w-72 md:translate-x-0 ${
        open ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      <div className="mb-10 px-4 text-center">
        <h2 className="text-xl font-bold text-sidebar-text">{title}</h2>
        <p className="mt-2 text-sm text-sidebar-muted">{subtitle}</p>
      </div>

      <div className="mb-6 px-2">
        <NotificationBell onClose={onClose} />
      </div>

      <nav className="flex flex-1 flex-col gap-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClose}
            className={({ isActive }) =>
              `rounded-control px-4 py-3.5 text-center text-base font-semibold transition-colors ${
                isActive
                  ? 'bg-sidebar-active text-sidebar-text'
                  : 'text-sidebar-muted hover:bg-white/10 hover:text-sidebar-text'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-4 px-0">
        <ThemeToggle />
      </div>

      {onLogout && (
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 rounded-control px-4 py-3.5 text-center text-base font-semibold text-sidebar-muted transition-colors hover:bg-white/10 hover:text-sidebar-text"
        >
          تسجيل الخروج
        </button>
      )}
    </aside>
  );
}
