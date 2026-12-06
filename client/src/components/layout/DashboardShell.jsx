import { useState } from 'react';
import Sidebar from './Sidebar';
import { useAuth } from '../../context/auth-context';

function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 6h16M4 12h16M4 18h16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function DashboardShell({ theme, sidebarTitle, sidebarSubtitle, navItems, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { logout } = useAuth();

  function handleLogout() {
    setSidebarOpen(false);
    logout();
  }

  return (
    <div data-theme={theme} className="min-h-screen overflow-x-hidden bg-bg">
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-sidebar px-4 py-3 text-sidebar-text md:hidden">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="فتح القائمة"
          className="rounded-control p-2 transition-colors hover:bg-sidebar-active"
        >
          <MenuIcon />
        </button>
        <span className="text-lg font-bold">{sidebarTitle}</span>
      </header>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        title={sidebarTitle}
        subtitle={sidebarSubtitle}
        items={navItems}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      <main className="min-h-screen p-6 md:mr-72 md:px-10 md:py-8">{children}</main>
    </div>
  );
}
