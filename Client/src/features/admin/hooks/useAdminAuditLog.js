import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adminAuditLogService } from '../services/adminAuditLogService';
import {
  ADMIN_AUDIT_PAGE_SIZE,
  DEFAULT_AUDIT_TARGET_TYPES,
  applyClientAuditFilterAndPagination,
} from '../validations/adminAuditLogUtils';

const INITIAL_AUDIT_STATE = {
  records: [],
  serverActors: [],
  isServerPaginated: true,
  pagination: {
    page: 1,
    pageSize: ADMIN_AUDIT_PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  },
};

/**
 * Stateful read-only hook for Screen 62 — Admin Audit Log (`/admin/audit-log`).
 * Handles protected retrieval, debounced search, targetType/actor filters, pagination,
 * and authorized read-only metadata detail inspection.
 */
export function useAdminAuditLog() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('all');
  const [actorFilter, setActorFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [ledgerData, setLedgerData] = useState(INITIAL_AUDIT_STATE);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [inspectedRecord, setInspectedRecord] = useState(null);
  const [isInspectLoading, setIsInspectLoading] = useState(false);
  const [inspectError, setInspectError] = useState(null);

  const listAbortRef = useRef(null);
  const detailAbortRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadAuditLogs = useCallback(
    async ({
      page = currentPage,
      search = debouncedSearch,
      targetType = targetTypeFilter,
      actor = actorFilter,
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
        const result = await adminAuditLogService.fetchAuditLogs({
          page,
          pageSize: ADMIN_AUDIT_PAGE_SIZE,
          search,
          targetType,
          actor,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!result) {
          setLedgerData(INITIAL_AUDIT_STATE);
          setLoadError({
            status: 503,
            code: 'AUDIT_LOG_UNAVAILABLE',
            title: 'Administrative audit log unavailable',
            message:
              'The administration server did not return a readable audit ledger. No client-generated placeholder entries are displayed.',
          });
          return;
        }

        setLedgerData(result);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setLedgerData(INITIAL_AUDIT_STATE);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ADMIN_AUDIT_LOAD_FAILED',
          title: err?.title || 'Unable to load administrative audit log',
          message:
            err?.message ||
            'Could not retrieve immutable audit records from the protected administration backend.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [currentPage, debouncedSearch, targetTypeFilter, actorFilter]
  );

  useEffect(() => {
    loadAuditLogs({
      page: currentPage,
      search: debouncedSearch,
      targetType: targetTypeFilter,
      actor: actorFilter,
      isManualRefresh: false,
    });
    return () => {
      if (listAbortRef.current) listAbortRef.current.abort();
      if (detailAbortRef.current) detailAbortRef.current.abort();
    };
  }, [loadAuditLogs, currentPage, debouncedSearch, targetTypeFilter, actorFilter]);

  const displayedView = useMemo(() => {
    if (ledgerData.isServerPaginated) {
      return {
        records: ledgerData.records,
        pagination: ledgerData.pagination,
      };
    }
    return applyClientAuditFilterAndPagination(ledgerData.records, {
      search: debouncedSearch,
      targetType: targetTypeFilter,
      actor: actorFilter,
      page: currentPage,
      pageSize: ADMIN_AUDIT_PAGE_SIZE,
    });
  }, [ledgerData, debouncedSearch, targetTypeFilter, actorFilter, currentPage]);

  const availableTargetTypes = useMemo(() => {
    const merged = new Set(DEFAULT_AUDIT_TARGET_TYPES);
    for (const rec of ledgerData.records) {
      if (rec.targetType) merged.add(rec.targetType);
    }
    return Array.from(merged);
  }, [ledgerData.records]);

  const availableActors = useMemo(() => {
    const merged = new Set(ledgerData.serverActors);
    for (const rec of ledgerData.records) {
      if (rec.actorName) merged.add(rec.actorName);
    }
    return Array.from(merged);
  }, [ledgerData.serverActors, ledgerData.records]);

  const handleSearchChange = useCallback((value) => {
    setSearchInput(value);
    setCurrentPage(1);
  }, []);

  const handleTargetTypeChange = useCallback((value) => {
    setTargetTypeFilter(value);
    setCurrentPage(1);
  }, []);

  const handleActorChange = useCallback((value) => {
    setActorFilter(value);
    setCurrentPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setTargetTypeFilter('all');
    setActorFilter('all');
    setCurrentPage(1);
  }, []);

  const handleInspectRecord = useCallback(async (recordRow) => {
    if (!recordRow) return;
    if (detailAbortRef.current) detailAbortRef.current.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setInspectedRecord(recordRow);
    setInspectError(null);
    setIsInspectLoading(true);

    try {
      const detailed = await adminAuditLogService.fetchAuditRecordDetail(recordRow.id, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (detailed) {
        setInspectedRecord((prev) =>
          Object.freeze({
            ...prev,
            ...detailed,
            detail: detailed.detail || prev?.detail || '',
          })
        );
      }
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setInspectError({
        status: err?.status ?? 0,
        title: err?.title || 'Extended metadata unavailable',
        message:
          err?.status === 403
            ? 'Your administrator role is not authorized to view extended audit metadata for this record.'
            : err?.message || 'Extended audit metadata could not be loaded from the server.',
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsInspectLoading(false);
      }
    }
  }, []);

  const handleCloseInspector = useCallback(() => {
    if (detailAbortRef.current) detailAbortRef.current.abort();
    setInspectedRecord(null);
    setInspectError(null);
  }, []);

  return {
    records: displayedView.records,
    pagination: displayedView.pagination,
    availableTargetTypes,
    availableActors,
    searchInput,
    targetTypeFilter,
    actorFilter,
    isLoading,
    isRefreshing,
    loadError,
    inspectedRecord,
    isInspectLoading,
    inspectError,
    handleSearchChange,
    handleTargetTypeChange,
    handleActorChange,
    handleResetFilters,
    setCurrentPage,
    handleInspectRecord,
    handleCloseInspector,
    reloadAuditLogs: () => loadAuditLogs({ isManualRefresh: false }),
    refreshAuditLogs: () => loadAuditLogs({ isManualRefresh: true }),
  };
}
