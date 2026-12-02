import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  WORKSPACE_ACCOUNT_NAV,
  WORKSPACE_PRIMARY_NAV,
} from '../../app/constants/navigation';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../app/constants/routes';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { getUserInitials } from '../../features/dashboard/services/dashboardService';
import {
  getCachedUnreadCount,
  NOTIFICATIONS_UNREAD_EVENT,
} from '../../features/notifications/services/notificationsService';
import { extractFirstName } from '../../features/onboarding/services/onboardingService';

/**
 * Canonical Student Workspace Shell (persistent 256px sidebar on desktop, slide-over drawer
 * on mobile/tablet, sticky top header with search, notifications bell, and profile menu).
 * Reused across all authenticated student workspace screens.
 */
export default function WorkspaceLayout({
  pageTitle = 'Dashboard',
  pageSubtitle = '',
  breadcrumb = null,
  activeTasksCount = null,
  unreadNotificationCount = 0,
  programLabel = '',
  headerActions = null,
  hideHeaderSearch = false,
  mainClassName = 'max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6',
  children,
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();

  // Derive mobile drawer and profile dropdown state from pathname so navigation closes them cleanly
  const [drawerOpenPath, setDrawerOpenPath] = useState(null);
  const [profileMenuPath, setProfileMenuPath] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [syncedUnreadCount, setSyncedUnreadCount] = useState(() => getCachedUnreadCount());

  const profileMenuRef = useRef(null);

  const sidebarOpen = drawerOpenPath === pathname;
  const profileMenuOpen = profileMenuPath === pathname;

  useEffect(() => {
    const handleUnreadSync = (event) => {
      const nextCount = event?.detail?.unreadCount;
      if (typeof nextCount === 'number' && Number.isFinite(nextCount)) {
        setSyncedUnreadCount(Math.max(0, nextCount));
      }
    };
    window.addEventListener(NOTIFICATIONS_UNREAD_EVENT, handleUnreadSync);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UNREAD_EVENT, handleUnreadSync);
    };
  }, []);

  const effectiveUnreadCount =
    typeof syncedUnreadCount === 'number'
      ? syncedUnreadCount
      : Math.max(0, Number(unreadNotificationCount) || 0);
  const isOnNotificationsPage = pathname === WORKSPACE_ROUTES.NOTIFICATIONS;

  useEffect(() => {
    if (!sidebarOpen && !profileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setDrawerOpenPath(null);
        setProfileMenuPath(null);
      }
    };

    const handleClickOutside = (event) => {
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setProfileMenuPath(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [sidebarOpen, profileMenuOpen]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      navigate(WORKSPACE_ROUTES.SEARCH);
      return;
    }
    navigate(`${WORKSPACE_ROUTES.SEARCH}?q=${encodeURIComponent(trimmed)}`);
  };

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setProfileMenuPath(null);
    try {
      await logout();
      navigate(AUTH_ROUTES.LOGIN, { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  const displayName = user?.name?.trim() || 'Student Account';
  const firstName = extractFirstName(user?.name) || 'Account';
  const initials = getUserInitials(user?.name);
  const resolvedProgram = programLabel || user?.program || 'Student Workspace';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-on-background font-body">
      {/* Skip link for keyboard users */}
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-primary-navy focus:text-on-primary-navy focus:font-label focus:text-label-lg"
      >
        Skip to workspace content
      </a>

      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          id="sidebar-backdrop"
          onClick={() => setDrawerOpenPath(null)}
          className="fixed inset-0 bg-primary-navy/40 z-30 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Persistent Left Sidebar (Desktop) / Slide-over Drawer (Mobile) */}
      <aside
        id="workspace-sidebar"
        aria-label="Workspace sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-primary-navy text-on-primary-navy flex flex-col justify-between min-h-screen transform transition-transform duration-surface-enter ease-surface-enter lg:translate-x-0 lg:static lg:shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-6 p-4">
          {/* Brand Header */}
          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <Link
              to={WORKSPACE_ROUTES.DASHBOARD}
              className="flex items-center gap-2.5 text-on-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-primary text-on-primary shrink-0">
                <img
                  src="/images/logo/smart-ai-icon-white.svg"
                  alt=""
                  aria-hidden="true"
                  className="w-5 h-5 object-contain"
                />
              </span>
              <span className="font-title text-title-sm text-on-primary-navy leading-tight whitespace-nowrap">
                Smart AI Study Planner
              </span>
            </Link>
            <button
              id="close-sidebar-btn"
              type="button"
              aria-label="Close navigation"
              onClick={() => setDrawerOpenPath(null)}
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-on-primary-navy/80 hover:text-on-primary-navy hover:bg-on-primary-navy/10 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Student workspace navigation" className="flex flex-col gap-1">
            {WORKSPACE_PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                end={item.end}
                className={({ isActive }) => {
                  const active =
                    isActive ||
                    (item.key === 'focus' && pathname.startsWith('/sessions/'));
                  return `flex items-center justify-between gap-2 px-3 py-2 rounded transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-primary-navy/80 hover:text-on-primary-navy hover:bg-on-primary-navy/10'
                  }`;
                }}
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
                {item.showActiveTasksBadge &&
                  typeof activeTasksCount === 'number' &&
                  activeTasksCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-on-primary-navy/15 text-on-primary-navy font-label text-label-md tabular-nums">
                      {activeTasksCount}
                    </span>
                  )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom Account & Settings */}
        <div className="p-4 border-t border-on-primary-navy/15 flex flex-col gap-3">
          <nav aria-label="Account navigation" className="flex flex-col gap-1">
            {WORKSPACE_ACCOUNT_NAV.map((item) => (
              <NavLink
                key={item.key}
                to={item.to}
                className={({ isActive }) => {
                  const active =
                    isActive ||
                    (item.key === 'settings' && pathname.startsWith('/settings'));
                  return `flex items-center gap-3 px-3 py-2 rounded transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-primary-navy/80 hover:text-on-primary-navy hover:bg-on-primary-navy/10'
                  }`;
                }}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="font-label text-label-lg">{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-3 px-2 pt-2 border-t border-on-primary-navy/15">
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt=""
                aria-hidden="true"
                className="w-8 h-8 rounded-full object-cover shrink-0"
              />
            ) : (
              <div
                className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-md shrink-0"
                aria-hidden="true"
              >
                {initials}
              </div>
            )}
            <div className="min-w-0 flex flex-col">
              <span className="font-label text-label-lg text-on-primary-navy truncate">
                {displayName}
              </span>
              <span className="font-label text-label-md text-on-primary-navy/75 truncate">
                {resolvedProgram}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-surface border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              id="open-sidebar-btn"
              type="button"
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              aria-controls="workspace-sidebar"
              onClick={() => setDrawerOpenPath(pathname)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-on-surface shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>
            {breadcrumb ? (
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0">
                {breadcrumb}
              </nav>
            ) : (
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-headline text-title-md text-primary-navy whitespace-nowrap">
                  {pageTitle}
                </span>
                {pageSubtitle && (
                  <>
                    <span className="hidden sm:inline text-border" aria-hidden="true">
                      |
                    </span>
                    <span className="hidden sm:inline font-body text-body-sm text-text-secondary truncate">
                      {pageSubtitle}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Search Input */}
            {!hideHeaderSearch && (
              <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative w-64">
                <span
                  className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <label htmlFor="workspace-search" className="sr-only">
                  Search subjects, tasks, or exams
                </label>
                <input
                  id="workspace-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search subjects, tasks, exams..."
                  className="w-full h-9 pl-9 pr-3 rounded border border-border bg-background font-body text-body-sm text-on-surface placeholder:text-text-secondary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </form>
            )}

            {headerActions}

            {/* Notification Bell */}
            <Link
              to={WORKSPACE_ROUTES.NOTIFICATIONS}
              aria-current={isOnNotificationsPage ? 'page' : undefined}
              aria-label={
                effectiveUnreadCount > 0
                  ? `Open notifications (${effectiveUnreadCount} unread)`
                  : 'Open notifications'
              }
              className={`relative inline-flex items-center justify-center w-9 h-9 rounded border transition-colors duration-state-change shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                isOnNotificationsPage
                  ? 'border-primary bg-soft-teal text-primary-navy'
                  : 'border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-primary-navy'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                notifications
              </span>
              {effectiveUnreadCount > 0 && (
                <span
                  id="header-unread-dot"
                  aria-hidden="true"
                  className="absolute top-2 right-2 inline-block w-2 h-2 rounded-full bg-primary"
                />
              )}
            </Link>

            {/* Profile Menu Trigger */}
            <div ref={profileMenuRef} className="relative">
              <button
                id="profile-menu-btn"
                type="button"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() =>
                  setProfileMenuPath((prev) => (prev === pathname ? null : pathname))
                }
                className="inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded border border-border bg-surface hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt=""
                    aria-hidden="true"
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-primary-navy text-on-primary-navy flex items-center justify-center font-label text-label-md">
                    {initials}
                  </span>
                )}
                <span className="hidden sm:inline font-label text-label-md text-primary-navy max-w-[100px] truncate">
                  {firstName}
                </span>
                <span
                  className="material-symbols-outlined text-[16px] text-text-secondary"
                  aria-hidden="true"
                >
                  expand_more
                </span>
              </button>

              {profileMenuOpen && (
                <div
                  id="profile-dropdown"
                  className="absolute right-0 mt-1.5 w-52 rounded-md bg-surface border border-border shadow-sm py-1 z-30"
                  role="menu"
                >
                  <Link
                    to={WORKSPACE_ROUTES.SETTINGS}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Profile Settings
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.SETTINGS_ACADEMIC}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Academic Preferences
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.SETTINGS_SCHEDULE}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Schedule Preferences
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Notification Settings
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.SETTINGS_SECURITY}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Account Security
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.SETTINGS_CONNECTED}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Connected Services
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.SETTINGS_DATA_PRIVACY}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Data &amp; Privacy
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.BILLING}
                    role="menuitem"
                    className="block px-3.5 py-2 font-body text-body-sm text-on-surface hover:bg-surface-subtle"
                  >
                    Subscription &amp; Usage
                  </Link>
                  <div className="my-1 border-t border-border" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={isSigningOut}
                    onClick={handleSignOut}
                    className="w-full text-left px-3.5 py-2 font-body text-body-sm text-error hover:bg-soft-red/40 cursor-pointer disabled:opacity-60"
                  >
                    {isSigningOut ? 'Signing out...' : 'Sign Out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          id="workspace-main"
          className={`flex-1 w-full mx-auto flex flex-col ${mainClassName}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
