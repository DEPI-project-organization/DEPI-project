import { useEffect, useState } from 'react';

/* ============================================================
   زرار الوضع الليلي / النهاري
   بيحفظ الاختيار في localStorage، فبيفضل ثابت بعد الريفريش.
   ============================================================ */
const MODE_KEY = 'ui-mode';

export function readMode() {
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

function CompactMoonIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
    </svg>
  );
}

function CompactSunIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

export default function ThemeToggle({ compact = false }) {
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

  function handleToggle() {
    setMode(isDark ? 'light' : 'dark');
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleToggle}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-line-soft bg-surface text-content hover:bg-bg"
        aria-label={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
        title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
      >
        {isDark ? <CompactSunIcon /> : <CompactMoonIcon />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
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
