import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { adminUsersService } from '../services/adminUsersService';
import {
  ADMIN_ACTION_REASON_CATEGORIES,
  isValidAdminUserId,
  validateSensitiveActionForm,
} from '../validations/adminUserDetailUtils';

/**
 * Stateful hook for Screen 57 — Admin User Detail (`/admin/users/:userId`).
 * Retrieves least-privilege user metadata, subscription & aggregate usage summaries,
 * and audit trail from GET /api/v1/admin/users/:userId.
 * All sensitive status changes require validated category + reason and server confirmation.
 */
export function useAdminUserDetail() {
  const { userId = '' } = useParams();
  const { user: currentAdmin } = useAuth();
  const currentAdminId = currentAdmin?.id ? String(currentAdmin.id) : null;

  const isValidId = isValidAdminUserId(userId);

  const [detail, setDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [reasonPanelOpen, setReasonPanelOpen] = useState(false);
  const [reasonCategory, setReasonCategory] = useState(ADMIN_ACTION_REASON_CATEGORIES[0]);
  const [ticketRef, setTicketRef] = useState('');
  const [reasonNote, setReasonNote] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [isMutating, setIsMutating] = useState(false);
  const [actionBanner, setActionBanner] = useState('');
  const [actionError, setActionError] = useState(null);

  const abortRef = useRef(null);

  const loadUserDetail = useCallback(
    async ({ isManualRefresh = false } = {}) => {
      if (abortRef.current) abortRef.current.abort();

      if (!isValidId) {
        setDetail(null);
        setLoadError({
          status: 404,
          code: 'INVALID_USER_ID',
          title: 'User account not found',
          message: `The identifier "${userId}" is not a valid user account reference.`,
        });
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const result = await adminUsersService.fetchUserDetail(userId, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!result) {
          setDetail(null);
          setLoadError({
            status: 404,
            code: 'USER_NOT_FOUND',
            title: 'User account not found',
            message: `No registered account could be found matching "${userId}".`,
          });
          return;
        }

        setDetail(result);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setDetail(null);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ADMIN_USER_DETAIL_LOAD_FAILED',
          title:
            err?.status === 404 && err?.code !== 'ENDPOINT_NOT_AVAILABLE'
              ? 'User account not found'
              : err?.title || 'Unable to load user details',
          message:
            err?.message ||
            'Could not retrieve authorized administrative details for this user account.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [isValidId, userId]
  );

  useEffect(() => {
    loadUserDetail({ isManualRefresh: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadUserDetail]);

  const isSelfAccount = Boolean(currentAdminId && detail && String(detail.id) === currentAdminId);
  const isSuspended = detail?.accountStatus === 'SUSPENDED';

  const openReasonPanel = useCallback(() => {
    if (!detail || isSelfAccount) return;
    setFormErrors({});
    setActionError(null);
    setActionBanner('');
    setReasonCategory(
      detail.accountStatus === 'SUSPENDED'
        ? 'Appeal approved / verified'
        : ADMIN_ACTION_REASON_CATEGORIES[0]
    );
    setReasonPanelOpen(true);
  }, [detail, isSelfAccount]);

  const closeReasonPanel = useCallback(() => {
    if (isMutating) return;
    setReasonPanelOpen(false);
    setFormErrors({});
    setActionError(null);
  }, [isMutating]);

  const submitStatusAction = useCallback(
    async (event) => {
      if (event && typeof event.preventDefault === 'function') {
        event.preventDefault();
      }
      if (!detail || isSelfAccount || isMutating) return;

      const validation = validateSensitiveActionForm({
        category: reasonCategory,
        reference: ticketRef,
        note: reasonNote,
      });

      if (!validation.isValid) {
        setFormErrors(validation.errors);
        return;
      }

      const actionType = detail.accountStatus === 'SUSPENDED' ? 'reactivate' : 'suspend';
      setIsMutating(true);
      setFormErrors({});
      setActionError(null);
      setActionBanner('');

      try {
        const { auditLogId } = await adminUsersService.updateUserAccountStatus({
          userId: detail.id,
          actionType,
          category: validation.sanitized.category,
          reference: validation.sanitized.reference,
          reason: validation.sanitized.formattedReason,
        });

        setReasonPanelOpen(false);
        setTicketRef('');
        setReasonNote('');
        setActionBanner(
          `${detail.name}'s account has been ${
            actionType === 'suspend' ? 'suspended' : 'reactivated'
          } and logged to the immutable audit trail${auditLogId ? ` (${auditLogId})` : ''}.`
        );

        // Reload authoritative record + server audit history
        await loadUserDetail({ isManualRefresh: true });
      } catch (err) {
        setActionError({
          status: err?.status ?? 0,
          title:
            err?.title ||
            (actionType === 'suspend'
              ? 'Unable to suspend account'
              : 'Unable to reactivate account'),
          message:
            err?.message ||
            'The administration server could not process this status change. No changes were applied.',
          requestId: err?.requestId || null,
        });
      } finally {
        setIsMutating(false);
      }
    },
    [detail, isSelfAccount, isMutating, reasonCategory, ticketRef, reasonNote, loadUserDetail]
  );

  return {
    userId,
    detail,
    isSelfAccount,
    isSuspended,
    isLoading,
    isRefreshing,
    loadError,
    reasonPanelOpen,
    reasonCategory,
    ticketRef,
    reasonNote,
    formErrors,
    isMutating,
    actionBanner,
    actionError,
    setReasonCategory: (val) => {
      setReasonCategory(val);
      setFormErrors((prev) => ({ ...prev, category: undefined }));
    },
    setTicketRef: (val) => {
      setTicketRef(val);
      setFormErrors((prev) => ({ ...prev, reference: undefined }));
    },
    setReasonNote: (val) => {
      setReasonNote(val);
      setFormErrors((prev) => ({ ...prev, note: undefined }));
    },
    openReasonPanel,
    closeReasonPanel,
    submitStatusAction,
    dismissBanner: () => setActionBanner(''),
    reloadDetail: () => loadUserDetail({ isManualRefresh: false }),
    refreshDetail: () => loadUserDetail({ isManualRefresh: true }),
  };
}
