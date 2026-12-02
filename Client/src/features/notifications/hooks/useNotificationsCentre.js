import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import {
  NOTIFICATIONS_INVALIDATE_EVENT,
  notificationsService,
  syncUnreadNotificationCount,
} from '../services/notificationsService';
import {
  filterNotifications,
  filterOwnedNotifications,
} from '../validations/notificationsUtils';

/**
 * Stateful hook for Screen 35 — Notifications Centre.
 * Manages authenticated user notifications, read/unread filters, category filters,
 * single & bulk mark-as-read mutations, and live shared-header unread count synchronization.
 */
export function useNotificationsCentre() {
  const { user } = useAuth();
  const currentUserId = user?.id ?? null;

  const [notifications, setNotifications] = useState([]);
  const [readFilter, setReadFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [markingIds, setMarkingIds] = useState({});
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const abortRef = useRef(null);

  const loadNotifications = useCallback(
    async ({ silent = false } = {}) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      try {
        const result = await notificationsService.listNotifications({
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        const owned = filterOwnedNotifications(result.items, currentUserId);
        setNotifications(owned);
        const nextUnread = owned.filter((item) => !item.isRead).length;
        syncUnreadNotificationCount(nextUnread);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setNotifications([]);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'NOTIFICATIONS_LOAD_FAILED',
          title: err?.title || 'Unable to load notifications',
          message:
            err?.message ||
            'Could not retrieve your notifications from the backend service. Please try again.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    loadNotifications();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadNotifications]);

  useEffect(() => {
    const handleInvalidate = () => loadNotifications({ silent: true });
    window.addEventListener(NOTIFICATIONS_INVALIDATE_EVENT, handleInvalidate);
    return () => {
      window.removeEventListener(NOTIFICATIONS_INVALIDATE_EVENT, handleInvalidate);
    };
  }, [loadNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.isRead).length,
    [notifications]
  );

  const filteredNotifications = useMemo(
    () => filterNotifications(notifications, { readFilter, categoryFilter }),
    [notifications, readFilter, categoryFilter]
  );

  const hasActiveFilters = readFilter !== 'all' || categoryFilter !== 'all';

  const markAsRead = useCallback(
    async (notificationId) => {
      const target = notifications.find((item) => item.id === notificationId);
      if (!target || target.isRead || markingIds[notificationId]) return;

      // Defensive client ownership check before sending mutation
      if (currentUserId && target.userId && String(target.userId) !== String(currentUserId)) {
        setActionError({
          title: 'Notification access restricted',
          message: 'You can only update notifications belonging to your own account.',
        });
        return;
      }

      setActionError(null);
      setStatusMessage('');
      setMarkingIds((prev) => ({ ...prev, [notificationId]: true }));

      try {
        const updated = await notificationsService.markAsRead(notificationId);
        const nowIso = updated?.readAt || new Date().toISOString();

        setNotifications((prev) => {
          const next = prev.map((item) =>
            item.id === notificationId
              ? { ...item, isRead: true, readAt: nowIso }
              : item
          );
          syncUnreadNotificationCount(next.filter((i) => !i.isRead).length);
          return next;
        });
        setStatusMessage('Notification marked as read.');
        emitDashboardInvalidate();
      } catch (err) {
        setActionError({
          title: err?.title || 'Unable to mark notification as read',
          message:
            err?.message || 'The server could not update this notification. Please try again.',
        });
      } finally {
        setMarkingIds((prev) => {
          const next = { ...prev };
          delete next[notificationId];
          return next;
        });
      }
    },
    [notifications, markingIds, currentUserId]
  );

  const markAllAsRead = useCallback(async () => {
    if (unreadCount === 0 || isMarkingAll) return;

    setActionError(null);
    setStatusMessage('');
    setIsMarkingAll(true);

    try {
      await notificationsService.markAllAsRead();
      const nowIso = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((item) => (item.isRead ? item : { ...item, isRead: true, readAt: nowIso }))
      );
      syncUnreadNotificationCount(0);
      setStatusMessage('All notifications marked as read.');
      emitDashboardInvalidate();
    } catch (err) {
      setActionError({
        title: err?.title || 'Unable to mark all notifications as read',
        message:
          err?.message || 'The server could not mark all notifications as read. Please try again.',
      });
    } finally {
      setIsMarkingAll(false);
    }
  }, [unreadCount, isMarkingAll]);

  const resetFilters = useCallback(() => {
    setReadFilter('all');
    setCategoryFilter('all');
  }, []);

  return {
    notifications,
    filteredNotifications,
    totalCount: notifications.length,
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
    clearActionError: () => setActionError(null),
    reloadNotifications: () => loadNotifications({ silent: false }),
    markAsRead,
    markAllAsRead,
  };
}
