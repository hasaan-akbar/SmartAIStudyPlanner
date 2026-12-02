import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { adminUsersService } from '../services/adminUsersService';
import {
  ADMIN_USERS_PAGE_SIZE,
  applyClientUsersFilterAndPagination,
  validateAdminActionReason,
} from '../validations/adminUsersUtils';

const INITIAL_DIRECTORY = {
  users: [],
  isServerPaginated: true,
  pagination: {
    page: 1,
    pageSize: ADMIN_USERS_PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  },
};

/**
 * Stateful hook for Screen 56 — Admin User Management (`/admin/users`).
 * Handles protected directory loading, debounced search, status/subscription filtering,
 * server/client pagination, audited suspend/reactivate confirmation workflow, and self-suspension guard.
 */
export function useAdminUsers() {
  const { user: currentAdmin } = useAuth();
  const currentAdminId = currentAdmin?.id ? String(currentAdmin.id) : null;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [subscriptionFilter, setSubscriptionFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [directoryData, setDirectoryData] = useState(INITIAL_DIRECTORY);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [pendingAction, setPendingAction] = useState(null); // { user, actionType: 'suspend' | 'reactivate' }
  const [auditReason, setAuditReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [actionToast, setActionToast] = useState('');
  const [actionError, setActionError] = useState(null);

  const abortRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadUsers = useCallback(
    async ({
      page = currentPage,
      search = debouncedSearch,
      status = statusFilter,
      subscription = subscriptionFilter,
      isManualRefresh = false,
    } = {}) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const result = await adminUsersService.fetchUsers({
          page,
          pageSize: ADMIN_USERS_PAGE_SIZE,
          search,
          status,
          subscription,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setDirectoryData(result);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setDirectoryData(INITIAL_DIRECTORY);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ADMIN_USERS_LOAD_FAILED',
          title: err?.title || 'Unable to load user directory',
          message:
            err?.message ||
            'Could not retrieve registered user accounts from the protected administration API.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [currentPage, debouncedSearch, statusFilter, subscriptionFilter]
  );

  useEffect(() => {
    loadUsers({
      page: currentPage,
      search: debouncedSearch,
      status: statusFilter,
      subscription: subscriptionFilter,
      isManualRefresh: false,
    });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadUsers, currentPage, debouncedSearch, statusFilter, subscriptionFilter]);

  const { users, pagination } = useMemo(() => {
    if (directoryData.isServerPaginated) {
      return {
        users: directoryData.users,
        pagination: directoryData.pagination,
      };
    }
    const clientPaged = applyClientUsersFilterAndPagination(directoryData.users, {
      searchQuery: debouncedSearch,
      statusFilter,
      subscriptionFilter,
      page: currentPage,
      pageSize: ADMIN_USERS_PAGE_SIZE,
    });
    return {
      users: clientPaged.items,
      pagination: clientPaged.pagination,
    };
  }, [directoryData, debouncedSearch, statusFilter, subscriptionFilter, currentPage]);

  const handleSearchChange = useCallback((value) => {
    setSearchInput(value);
    setCurrentPage(1);
  }, []);

  const handleStatusFilterChange = useCallback((value) => {
    setStatusFilter(value);
    setCurrentPage(1);
  }, []);

  const handleSubscriptionFilterChange = useCallback((value) => {
    setSubscriptionFilter(value);
    setCurrentPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setSubscriptionFilter('all');
    setCurrentPage(1);
  }, []);

  const openConfirmAction = useCallback(
    (targetUser) => {
      if (!targetUser) return;
      if (currentAdminId && String(targetUser.id) === currentAdminId) {
        setActionError({
          status: 400,
          title: 'Action not permitted',
          message: 'You cannot suspend or modify your own active administrator account here.',
        });
        return;
      }

      const actionType = targetUser.accountStatus === 'SUSPENDED' ? 'reactivate' : 'suspend';
      setPendingAction({ user: targetUser, actionType });
      setAuditReason('');
      setReasonError('');
      setActionError(null);
      setActionToast('');
    },
    [currentAdminId]
  );

  const cancelConfirmAction = useCallback(() => {
    if (isMutating) return;
    setPendingAction(null);
    setAuditReason('');
    setReasonError('');
  }, [isMutating]);

  const confirmAccountAction = useCallback(async () => {
    if (!pendingAction || isMutating) return;

    const validation = validateAdminActionReason({
      actionType: pendingAction.actionType,
      reason: auditReason,
    });
    if (!validation.isValid) {
      setReasonError(validation.error);
      return;
    }

    setIsMutating(true);
    setReasonError('');
    setActionError(null);
    setActionToast('');

    try {
      const { user: updatedUser, auditLogId } = await adminUsersService.updateUserAccountStatus({
        userId: pendingAction.user.id,
        actionType: pendingAction.actionType,
        reason: validation.reason,
      });

      const targetId = pendingAction.user.id;
      const expectedStatus =
        updatedUser?.accountStatus ||
        (pendingAction.actionType === 'suspend' ? 'SUSPENDED' : 'ACTIVE');

      setDirectoryData((prev) => ({
        ...prev,
        users: prev.users.map((item) =>
          item.id === targetId
            ? { ...(updatedUser || item), accountStatus: expectedStatus }
            : item
        ),
      }));

      const statusLabel = expectedStatus === 'SUSPENDED' ? 'Suspended' : 'Active';
      setActionToast(
        `${pendingAction.user.name} is now ${statusLabel}. Action recorded in audit log${
          auditLogId ? ` (${auditLogId})` : ''
        }.`
      );
      setPendingAction(null);
      setAuditReason('');
    } catch (err) {
      setActionError({
        status: err?.status ?? 0,
        title:
          err?.title ||
          (pendingAction.actionType === 'suspend'
            ? 'Unable to suspend account'
            : 'Unable to reactivate account'),
        message:
          err?.message ||
          'The administration server could not complete this account status change. No changes were applied.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsMutating(false);
    }
  }, [pendingAction, isMutating, auditReason]);

  const hasActiveFilters = Boolean(
    searchInput.trim() || statusFilter !== 'all' || subscriptionFilter !== 'all'
  );

  return {
    currentAdminId,
    searchInput,
    statusFilter,
    subscriptionFilter,
    hasActiveFilters,
    users,
    pagination,
    isLoading,
    isRefreshing,
    loadError,
    pendingAction,
    auditReason,
    reasonError,
    isMutating,
    actionToast,
    actionError,
    handleSearchChange,
    handleStatusFilterChange,
    handleSubscriptionFilterChange,
    resetFilters,
    goToPage: (nextPage) => setCurrentPage(Math.max(1, Number(nextPage) || 1)),
    openConfirmAction,
    cancelConfirmAction,
    handleAuditReasonChange: (value) => {
      setAuditReason(value);
      if (reasonError) setReasonError('');
    },
    confirmAccountAction,
    dismissToast: () => setActionToast(''),
    dismissActionError: () => setActionError(null),
    reloadUsers: () => loadUsers({ isManualRefresh: false }),
    refreshUsers: () => loadUsers({ isManualRefresh: true }),
  };
}
