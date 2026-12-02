import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ADMIN_PRIMARY_NAV } from '../../app/constants/navigation';
import { ADMIN_ROUTES } from '../../app/constants/routes';
import { useAuth } from '../../features/auth/hooks/useAuth';

function getAdminInitials(name, email) {
  const source = String(name || email || 'AD').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Reusable Administration Console Shell (Screen 55+).
 * Dedicated isolated navigation sidebar, responsive mobile drawer, sticky operational header,
 * and authenticated administrator sign-out footer.
 */
export default function AdminLayout({
  pageTitle = 'Operations Overview',
  pageSubtitle = '',
  headerLeft = null,
  headerActions = null,
  apiErrorBadgeCount = null,
  mainClassName = 'max-w-7xl px-4 sm:px-6 lg:px-8 py-6 gap-6',
  children,
}) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  const adminName = user?.fullName || user?.name || 'Administrator';
  const adminRoleLabel = user?.adminTitle || user?.title || 'Operations Admin';
  const initials = getAdminInitials(adminName, user?.email);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await logout();
      navigate(ADMIN_ROUTES.LOGIN, { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-on-background font-body">
      {/* Skip link for keyboard navigation */}
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-primary-navy focus:text-on-primary-navy focus:font-label focus:text-label-lg"
      >
        Skip to administration content
      </a>

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-primary-navy/40 z-30 lg:hidden"
        />
      ) : null}

      {/* Dedicated Administrative Navigation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-primary-navy text-on-primary-navy flex flex-col justify-between min-h-screen shrink-0 transform transition-transform duration-surface-enter ease-surface-enter lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-6 p-4">
          <div className="flex items-center justify-between gap-2 px-2 pt-1 min-w-0">
            <Link
              to={ADMIN_ROUTES.DASHBOARD}
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-2.5 text-on-primary-navy min-w-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary text-on-primary shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  admin_panel_settings
                </span>
              </span>
              <div className="min-w-0 flex flex-col">
                <span className="font-title text-title-sm text-on-primary-navy leading-tight truncate">
                  Smart AI Study Planner
                </span>
                <span className="font-label text-label-sm text-on-primary-navy/75 uppercase tracking-wider truncate">
                  Admin Console
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close admin navigation"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-on-primary-navy/80 hover:text-on-primary-navy hover:bg-on-primary-navy/10 shrink-0 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          <nav aria-label="Administrative navigation" className="flex flex-col gap-1">
            {ADMIN_PRIMARY_NAV.map((item) => {
              const showBadge =
                item.showErrorBadge &&
                typeof apiErrorBadgeCount === 'number' &&
                apiErrorBadgeCount > 0;

              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  end={Boolean(item.end)}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 px-3 py-2 rounded transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : 'text-on-primary-navy/85 hover:text-on-primary-navy hover:bg-on-primary-navy/10'
                    }`
                  }
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className="material-symbols-outlined text-[18px] shrink-0"
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="font-label text-label-lg truncate">{item.label}</span>
                  </span>

                  {showBadge ? (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm tabular-nums shrink-0">
                      {apiErrorBadgeCount > 99 ? '99+' : apiErrorBadgeCount}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-on-primary-navy/15 flex flex-col gap-3">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div
              className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-md shrink-0"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0 flex flex-col">
              <span className="font-label text-label-lg text-on-primary-navy truncate">
                {adminName}
              </span>
              <span className="font-label text-label-md text-on-primary-navy/75 truncate">
                {adminRoleLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={isSigningOut}
            onClick={handleSignOut}
            className="flex items-center gap-2 px-2 py-1.5 rounded text-on-primary-navy/80 hover:text-on-primary-navy hover:bg-on-primary-navy/10 font-label text-label-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              logout
            </span>
            <span>{isSigningOut ? 'Signing Out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* Main Enterprise Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Operational Bar */}
        <header className="bg-surface border-b border-border px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-primary-navy shrink-0 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>

            {headerLeft ? (
              headerLeft
            ) : (
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-title-md text-primary-navy leading-tight truncate">
                  {pageTitle}
                </h1>
                {pageSubtitle ? (
                  <span className="font-body text-body-sm text-text-secondary truncate">
                    {pageSubtitle}
                  </span>
                ) : null}
              </div>
            )}
          </div>

          {headerActions ? (
            <div className="flex flex-wrap items-center gap-2.5">{headerActions}</div>
          ) : null}
        </header>

        <main
          id="admin-main-content"
          className={`flex-1 w-full mx-auto flex flex-col ${mainClassName}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
