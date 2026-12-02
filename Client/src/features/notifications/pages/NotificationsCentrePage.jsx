import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import NotificationFeedItem from '../components/NotificationFeedItem';
import {
  NotificationsEmptyState,
  NotificationsErrorState,
  NotificationsLoadingSkeleton,
} from '../components/NotificationsStates';
import { useNotificationsCentre } from '../hooks/useNotificationsCentre';
import { NOTIFICATION_FILTER_CATEGORIES } from '../validations/notificationsUtils';

/**
 * Screen 35 — Notifications Centre (`/notifications`).
 * Retrieves authenticated user notifications, displays read/unread states,
 * supports single and bulk mark-as-read mutations, category/read filters,
 * contextual navigation, and live unread-count sync with WorkspaceLayout header.
 */
export default function NotificationsCentrePage() {
  const {
    filteredNotifications,
    totalCount,
    unreadCount,
    readFilter,
    categoryFilter,
    hasActiveFilters,
    isLoading,
    loadError,
    actionError,
    statusMessage,
    markingIds,
    isMarkingAll,
    setReadFilter,
    setCategoryFilter,
    resetFilters,
    clearActionError,
    reloadNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotificationsCentre();

  const canMarkAll = !isLoading && !loadError && unreadCount > 0 && !isMarkingAll;

  return (
    <WorkspaceLayout
      pageTitle="Notifications"
      pageSubtitle="Reminders, Deadlines & Account Activity"
      unreadNotificationCount={unreadCount}
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Mark All as Read */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-headline text-headline-lg text-primary-navy">
              Notifications Centre
            </h1>
            <span
              id="unread-count-pill"
              className={
                unreadCount > 0
                  ? 'inline-flex items-center px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-label-md tabular-nums'
                  : 'inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-md tabular-nums'
              }
            >
              {unreadCount} unread
            </span>
          </div>
          <p className="font-body text-body-md text-text-secondary">
            Stay on top of upcoming study reminders, task deadlines, exam alerts, and billing
            updates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            id="mark-all-read-btn"
            type="button"
            disabled={!canMarkAll}
            onClick={markAllAsRead}
            className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span
              className="material-symbols-outlined text-[18px] text-primary"
              aria-hidden="true"
            >
              done_all
            </span>
            <span>{isMarkingAll ? 'Marking all...' : 'Mark All as Read'}</span>
          </button>
        </div>
      </section>

      {/* Inline Action Error Banner (never fakes success on mutation failure) */}
      {actionError ? (
        <div
          role="alert"
          className="rounded-md border border-error/30 bg-soft-red px-4 py-3 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className="material-symbols-outlined text-[18px] text-error mt-0.5 shrink-0"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                {actionError.title}
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                {actionError.message}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={clearActionError}
            aria-label="Dismiss error"
            className="text-text-secondary hover:text-primary-navy cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      ) : null}

      {/* Accessible status feedback for confirmed backend updates */}
      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-md border border-success/25 bg-soft-green px-4 py-2.5 flex items-center gap-2 font-label text-label-md text-on-soft-green"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            check_circle
          </span>
          <span>{statusMessage}</span>
        </div>
      ) : null}

      {/* Filter Bar: All / Unread + Category Filters */}
      <section
        className="bg-surface border border-border rounded-md p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        aria-label="Notification filters"
      >
        <div
          className="inline-flex p-1 rounded bg-surface-subtle border border-border self-start"
          role="tablist"
          aria-label="Read status filter"
        >
          <button
            id="filter-all-btn"
            type="button"
            role="tab"
            aria-selected={readFilter === 'all'}
            onClick={() => setReadFilter('all')}
            className={
              readFilter === 'all'
                ? 'h-8 px-3 rounded bg-surface text-primary-navy font-label text-label-md shadow-sm whitespace-nowrap cursor-pointer transition-colors duration-state-change'
                : 'h-8 px-3 rounded text-text-secondary hover:text-primary-navy font-label text-label-md whitespace-nowrap cursor-pointer transition-colors duration-state-change'
            }
          >
            All ({totalCount})
          </button>
          <button
            id="filter-unread-btn"
            type="button"
            role="tab"
            aria-selected={readFilter === 'unread'}
            onClick={() => setReadFilter('unread')}
            className={
              readFilter === 'unread'
                ? 'h-8 px-3 rounded bg-surface text-primary-navy font-label text-label-md shadow-sm whitespace-nowrap cursor-pointer transition-colors duration-state-change'
                : 'h-8 px-3 rounded text-text-secondary hover:text-primary-navy font-label text-label-md whitespace-nowrap cursor-pointer transition-colors duration-state-change'
            }
          >
            Unread ({unreadCount})
          </button>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Notification categories"
        >
          {NOTIFICATION_FILTER_CATEGORIES.map((cat) => {
            const isActive = categoryFilter === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setCategoryFilter(cat.key)}
                className={
                  isActive
                    ? 'h-8 px-2.5 rounded-full bg-primary-navy text-on-primary-navy font-label text-label-md whitespace-nowrap cursor-pointer transition-colors duration-state-change'
                    : 'h-8 px-2.5 rounded-full bg-surface-subtle text-text-secondary hover:text-primary-navy font-label text-label-md whitespace-nowrap cursor-pointer transition-colors duration-state-change'
                }
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content Feed / Loading / Error / Empty */}
      {isLoading ? (
        <NotificationsLoadingSkeleton />
      ) : loadError ? (
        <NotificationsErrorState error={loadError} onRetry={reloadNotifications} />
      ) : filteredNotifications.length === 0 ? (
        <NotificationsEmptyState
          hasActiveFilters={hasActiveFilters}
          onResetFilters={resetFilters}
        />
      ) : (
        <section
          id="notification-feed"
          className="bg-surface border border-border rounded-md divide-y divide-border overflow-hidden"
          aria-label="Notification feed"
        >
          {filteredNotifications.map((notification) => (
            <NotificationFeedItem
              key={notification.id}
              notification={notification}
              isMarking={Boolean(markingIds[notification.id])}
              onMarkAsRead={markAsRead}
            />
          ))}
        </section>
      )}
    </WorkspaceLayout>
  );
}
