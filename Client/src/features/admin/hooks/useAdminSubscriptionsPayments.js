import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { isAuthorizedAdminUser } from '../services/adminAuthService';
import { adminSubscriptionsService } from '../services/adminSubscriptionsService';
import {
  ADMIN_EVENTS_PAGE_SIZE,
  DEFAULT_PAYMENT_PROVIDERS,
  applyClientEventsFilterAndPagination,
  isEligibleForProviderReconciliation,
  validateReconcileAuditNote,
} from '../validations/adminSubscriptionsUtils';

const INITIAL_LEDGER = {
  summary: {
    activeSubscriptions: null,
    failedPayments7d: null,
    duplicateWebhooks: null,
    webhookFailures: null,
  },
  events: [],
  isServerPaginated: true,
  pagination: {
    page: 1,
    pageSize: ADMIN_EVENTS_PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  },
};

/**
 * Stateful hook for Screen 60 — Admin Subscriptions & Payment Events (`/admin/subscriptions`).
 * Manages debounced search, payment/webhook/provider filters, pagination, authorized lifecycle
 * inspection, and audited server-verified provider reconciliation.
 */
export function useAdminSubscriptionsPayments() {
  const { user } = useAuth();
  const canAuditOperations = isAuthorizedAdminUser(user);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [webhookStatus, setWebhookStatus] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [ledgerData, setLedgerData] = useState(INITIAL_LEDGER);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [inspectedEvent, setInspectedEvent] = useState(null);
  const [isInspectLoading, setIsInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState(null);

  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [reconcileAuditNote, setReconcileAuditNote] = useState('');
  const [reconcileNoteError, setReconcileNoteError] = useState('');
  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileError, setReconcileError] = useState(null);
  const [actionToast, setActionToast] = useState('');

  const listAbortRef = useRef(null);
  const detailAbortRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadEvents = useCallback(
    async ({
      page = currentPage,
      search = debouncedSearch,
      pay = paymentStatus,
      webhook = webhookStatus,
      provider = providerFilter,
      isManualRefresh = false,
    } = {}) => {
      if (listAbortRef.current) listAbortRef.current.abort();
      const controller = new AbortController();
      listAbortRef.current = controller;

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const result = await adminSubscriptionsService.fetchSubscriptionsAndEvents({
          page,
          pageSize: ADMIN_EVENTS_PAGE_SIZE,
          search,
          paymentStatus: pay,
          webhookStatus: webhook,
          provider,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!result) {
          setLedgerData(INITIAL_LEDGER);
          setLoadError({
            status: 503,
            code: 'SUBSCRIPTIONS_LEDGER_UNAVAILABLE',
            title: 'Payment events ledger unavailable',
            message:
              'The administration server did not return a readable subscription and payment events ledger. No placeholder transactions are shown.',
          });
          return;
        }

        setLedgerData(result);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setLedgerData(INITIAL_LEDGER);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ADMIN_SUBSCRIPTIONS_LOAD_FAILED',
          title: err?.title || 'Unable to load subscriptions & payment events',
          message:
            err?.message ||
            'Could not retrieve payment transactions and webhook logs from the protected administration API.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [currentPage, debouncedSearch, paymentStatus, webhookStatus, providerFilter]
  );

  useEffect(() => {
    loadEvents({
      page: currentPage,
      search: debouncedSearch,
      pay: paymentStatus,
      webhook: webhookStatus,
      provider: providerFilter,
      isManualRefresh: false,
    });
    return () => {
      if (listAbortRef.current) listAbortRef.current.abort();
      if (detailAbortRef.current) detailAbortRef.current.abort();
    };
  }, [loadEvents, currentPage, debouncedSearch, paymentStatus, webhookStatus, providerFilter]);

  const displayedView = useMemo(() => {
    if (ledgerData.isServerPaginated) {
      return {
        events: ledgerData.events,
        pagination: ledgerData.pagination,
      };
    }
    return applyClientEventsFilterAndPagination(ledgerData.events, {
      search: debouncedSearch,
      paymentStatus,
      webhookStatus,
      provider: providerFilter,
      page: currentPage,
      pageSize: ADMIN_EVENTS_PAGE_SIZE,
    });
  }, [
    ledgerData,
    debouncedSearch,
    paymentStatus,
    webhookStatus,
    providerFilter,
    currentPage,
  ]);

  const availableProviders = useMemo(() => {
    const merged = new Set(DEFAULT_PAYMENT_PROVIDERS);
    for (const ev of ledgerData.events) {
      if (ev.provider && ev.provider !== 'Unknown') {
        merged.add(ev.provider);
      }
    }
    return Array.from(merged);
  }, [ledgerData.events]);

  const handleSearchChange = useCallback((value) => {
    setSearchInput(value);
    setCurrentPage(1);
  }, []);

  const handlePaymentStatusChange = useCallback((value) => {
    setPaymentStatus(value);
    setCurrentPage(1);
  }, []);

  const handleWebhookStatusChange = useCallback((value) => {
    setWebhookStatus(value);
    setCurrentPage(1);
  }, []);

  const handleProviderChange = useCallback((value) => {
    setProviderFilter(value);
    setCurrentPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setPaymentStatus('all');
    setWebhookStatus('all');
    setProviderFilter('all');
    setCurrentPage(1);
  }, []);

  const handleInspectEvent = useCallback(async (eventRow) => {
    if (!eventRow) return;
    if (detailAbortRef.current) detailAbortRef.current.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setInspectedEvent(eventRow);
    setInspectError(null);
    setReconcileOpen(false);
    setReconcileAuditNote('');
    setReconcileNoteError('');
    setReconcileError(null);
    setIsInspectLoading(true);

    try {
      const detailed = await adminSubscriptionsService.fetchPaymentEventDetail(
        eventRow.transactionRef,
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;
      if (detailed) {
        setInspectedEvent((prev) => ({
          ...prev,
          ...detailed,
          trace: detailed.trace || prev?.trace || '',
        }));
      }
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      // Preserve sanitized row summary while honestly reporting detail-fetch restriction/error.
      setInspectError({
        status: err?.status ?? 0,
        title: err?.title || 'Detailed trace unavailable',
        message:
          err?.status === 403
            ? 'Your administrator role is not authorized to view extended transaction details.'
            : err?.message || 'Extended lifecycle trace could not be loaded from the server.',
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsInspectLoading(false);
      }
    }
  }, []);

  const handleCloseInspector = useCallback(() => {
    if (isReconciling) return;
    if (detailAbortRef.current) detailAbortRef.current.abort();
    setInspectedEvent(null);
    setInspectError(null);
    setReconcileOpen(false);
    setReconcileAuditNote('');
    setReconcileNoteError('');
    setReconcileError(null);
  }, [isReconciling]);

  const handleOpenReconcile = useCallback(() => {
    if (!canAuditOperations || !isEligibleForProviderReconciliation(inspectedEvent)) return;
    setReconcileOpen(true);
    setReconcileAuditNote('');
    setReconcileNoteError('');
    setReconcileError(null);
  }, [canAuditOperations, inspectedEvent]);

  const handleSubmitReconcile = useCallback(async () => {
    if (!canAuditOperations || !inspectedEvent || isReconciling) return;

    const noteCheck = validateReconcileAuditNote(reconcileAuditNote);
    if (!noteCheck.isValid) {
      setReconcileNoteError(noteCheck.error);
      return;
    }

    setIsReconciling(true);
    setReconcileError(null);
    setActionToast('');

    try {
      const action =
        inspectedEvent.webhookStatus === 'Failed' || inspectedEvent.webhookStatus === 'Retrying'
          ? 'replay_webhook_verification'
          : 'reconcile_with_provider';
      const result = await adminSubscriptionsService.requestProviderVerification(
        inspectedEvent.transactionRef,
        {
          auditNote: noteCheck.value,
          action,
        }
      );

      setActionToast(result.message);
      setReconcileOpen(false);
      setReconcileAuditNote('');
      setReconcileNoteError('');
      if (result.event) {
        setInspectedEvent(result.event);
      }
      await loadEvents({ isManualRefresh: true });
    } catch (err) {
      setReconcileError({
        status: err?.status ?? 0,
        title: err?.title || 'Provider verification request failed',
        message:
          err?.message ||
          'The backend could not initiate provider verification. Transaction status was not modified.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsReconciling(false);
    }
  }, [canAuditOperations, inspectedEvent, isReconciling, reconcileAuditNote, loadEvents]);

  return {
    canAuditOperations,
    summary: ledgerData.summary,
    events: displayedView.events,
    pagination: displayedView.pagination,
    availableProviders,
    searchInput,
    paymentStatus,
    webhookStatus,
    providerFilter,
    isLoading,
    isRefreshing,
    loadError,
    inspectedEvent,
    isInspectLoading,
    inspectError,
    reconcileOpen,
    reconcileAuditNote,
    reconcileNoteError,
    isReconciling,
    reconcileError,
    actionToast,
    canReconcileInspected:
      canAuditOperations && isEligibleForProviderReconciliation(inspectedEvent),
    handleSearchChange,
    handlePaymentStatusChange,
    handleWebhookStatusChange,
    handleProviderChange,
    handleResetFilters,
    setCurrentPage,
    handleInspectEvent,
    handleCloseInspector,
    handleOpenReconcile,
    handleCancelReconcile: () => {
      if (isReconciling) return;
      setReconcileOpen(false);
      setReconcileNoteError('');
      setReconcileError(null);
    },
    handleReconcileNoteChange: (val) => {
      setReconcileAuditNote(val);
      setReconcileNoteError('');
      setReconcileError(null);
    },
    handleSubmitReconcile,
    dismissToast: () => setActionToast(''),
    reloadEvents: () => loadEvents({ isManualRefresh: false }),
    refreshEvents: () => loadEvents({ isManualRefresh: true }),
  };
}
