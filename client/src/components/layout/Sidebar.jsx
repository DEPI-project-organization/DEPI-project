// ===== FILE: client/src/components/Sidebar.jsx =====
// امسحي كل حاجة في الملف والصقي اللي تحت السطر ده كله

import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import NotificationBell from './NotificationBell';

/* ============================================================
   زرار الوضع الليلي / النهاري
   بيحفظ الاختيار في localStorage، فبيفضل ثابت بعد الريفريش.
   ============================================================ */
const MODE_KEY = 'ui-mode';

function readMode() {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch (e) {
    /* ignore */
  }
  return 'light';
}

function SunIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6a8.6 8.6 0 1 0 11 11Z" />
    </svg>
  );
}

function ThemeToggle() {
  const [mode, setMode] = useState(readMode);
  const isDark = mode === 'dark';

  useEffect(() => {
    document.documentElement.setAttribute('data-mode', mode);
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch (e) {
      /* ignore */
    }
  }, [mode]);

  return (
    <button
      type="button"
      onClick={() => setMode(isDark ? 'light' : 'dark')}
      className={`theme-toggle ${isDark ? 'is-dark' : 'is-light'}`}
      aria-label={isDark ? 'تحويل الموقع للوضع النهاري' : 'تحويل الموقع للوضع الليلي'}
      title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
    >
      <span className="theme-toggle-label">{isDark ? 'الوضع الليلي' : 'الوضع النهاري'}</span>
      <span className="theme-toggle-track" aria-hidden="true">
        <span className="theme-toggle-knob">{isDark ? <MoonIcon /> : <SunIcon />}</span>
      </span>
    </button>
  );
}

export default function Sidebar({ title, subtitle, items, open, onClose, onLogout }) {
  const asideRef = useRef(null);
  const location = useLocation();

  /* القوايم المنسدلة والـ modals بتترسم في document.body، بره عنصر الثيم،
     فبتاخد ألوان الثيم الافتراضي. السطر ده بينقل الثيم على <html> عشان
     كل حاجة تاخد نفس ألوان الدور. */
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
        {items.map((item) => (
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
