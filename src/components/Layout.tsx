import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

const NAV_GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/my-reports', label: 'My reports', icon: FolderKanban },
      { to: '/matches', label: 'AI matches', icon: Sparkles },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    label: 'RECOVERY',
    items: [
      { to: '/verification', label: 'Ownership claims', icon: ShieldCheck },
      { to: '/recovery', label: 'Recovery center', icon: PackageCheck },
    ],
  },
  {
    label: 'SYSTEM',
    items: [{ to: '/agents', label: 'Agent activity', icon: Activity }],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Overview',
  '/my-reports': 'My reports',
  '/matches': 'AI matches',
  '/notifications': 'Notifications',
  '/verification': 'Ownership claims',
  '/recovery': 'Recovery center',
  '/agents': 'Agent activity',
  '/report-lost': 'Report lost item',
  '/report-found': 'Report found item',
};

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentTitle = ROUTE_TITLES[location.pathname] || 'Workspace';

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  async function handleLogout() {
    await logout();
    navigate('/auth');
  }

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#DDE2D8] bg-[#F0F2EB] text-[#17251F]">
      <div className="flex items-center justify-between border-b border-[#DDE2D8] px-5 py-4">
        <Link to="/" aria-label="reclaim. home">
          <BrandMark />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[#617168] hover:bg-[#DDE7D5] hover:text-[#17251F] lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4">
        <Link
          to="/report-lost"
          onClick={() => setMobileOpen(false)}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-[10px] bg-[#153F35] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F3028]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New report</span>
        </Link>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-[#526259]">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#DDE7D5] font-semibold text-[#153F35]'
                        : 'text-[#526259] hover:bg-[#E7ECE2] hover:text-[#17251F]'
                    }`
                  }
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#DDE2D8] p-4">
        {user ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-[#DDE2D8] bg-white px-3 py-2.5">
              <div className="truncate text-sm font-semibold text-[#17251F]">{user.displayName}</div>
              <div className="truncate text-xs text-[#617168]">{user.email}</div>
              <div className="mt-1 text-[11px] font-medium text-[#236344]">
                {user.mode === 'firebase' ? 'Firebase Verified' : 'Local Campus Session'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#DDE2D8] bg-white px-3 py-2 text-xs font-semibold text-[#17251F] transition-colors hover:bg-[#F7F7F2]"
            >
              <LogOut className="h-4 w-4 text-[#617168]" aria-hidden="true" />
              Sign out
            </button>
          </div>
        ) : (
          <Link
            to="/auth"
            className="block w-full rounded-lg bg-[#153F35] px-3 py-2.5 text-center text-sm font-semibold text-white hover:bg-[#0F3028]"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F7F2] text-[#17251F]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#153F35] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-[#17251F]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#DDE2D8] bg-[#F7F7F2] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-[#DDE2D8] bg-white p-1.5 text-[#17251F] hover:bg-[#F0F2EB] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#617168]">
              <Link to="/dashboard" className="font-medium hover:text-[#153F35]">
                Workspace
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#17251F]">{currentTitle}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/report-found"
              className="hidden rounded-lg border border-[#DDE2D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#17251F] transition-colors hover:bg-[#F0F2EB] sm:inline-flex"
            >
              I found something
            </Link>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
