import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { adminAIUsageService } from '../services/adminAIUsageService';
import {
  ADMIN_AI_LOGS_PAGE_SIZE,
  applyClientAILogsFilterAndPagination,
} from '../validations/adminAIUsageUtils';

const INITIAL_TELEMETRY = {
  summary: {
    totalRequests: null,
    successRateLabel: '—',
    p95LatencyLabel: '—',
    failureEvents: null,
  },
  providers: [],
  logs: [],
  isServerPaginated: true,
  pagination: {
    page: 1,
    pageSize: ADMIN_AI_LOGS_PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  },
};

/**
 * Stateful hook for Screen 61 — Admin AI Usage & Error Logs (`/admin/ai-usage`).
 * Manages telemetry summary, provider health indicators, debounced search, date/status/category
 * filters, pagination, and sanitized operational trace inspection.
 */
export function useAdminAIUsageLogs() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dateRange, setDateRange] = useState('24h');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [telemetryData, setTelemetryData] = useState(INITIAL_TELEMETRY);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [inspectedLog, setInspectedLog] = useState(null);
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

  const loadLogs = useCallback(
    async ({
      page = currentPage,
      search = debouncedSearch,
      range = dateRange,
      status = statusFilter,
      category = categoryFilter,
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
        const result = await adminAIUsageService.fetchAIUsageLogs({
          page,
          pageSize: ADMIN_AI_LOGS_PAGE_SIZE,
          search,
          dateRange: range,
          status,
          category,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!result) {
          setTelemetryData(INITIAL_TELEMETRY);
          setLoadError({
            status: 503,
            code: 'AI_TELEMETRY_UNAVAILABLE',
            title: 'AI telemetry logs unavailable',
            message:
              'The administration server did not return a readable AI usage log feed. No placeholder telemetry entries are shown.',
          });
          return;
        }

        setTelemetryData(result);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setTelemetryData(INITIAL_TELEMETRY);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ADMIN_AI_LOGS_LOAD_FAILED',
          title: err?.title || 'Unable to load AI usage & error logs',
          message:
            err?.message ||
            'Could not retrieve sanitized AI telemetry and error logs from the protected administration API.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [currentPage, debouncedSearch, dateRange, statusFilter, categoryFilter]
  );

  useEffect(() => {
    loadLogs({
      page: currentPage,
      search: debouncedSearch,
      range: dateRange,
      status: statusFilter,
      category: categoryFilter,
      isManualRefresh: false,
    });
    return () => {
      if (listAbortRef.current) listAbortRef.current.abort();
      if (detailAbortRef.current) detailAbortRef.current.abort();
    };
  }, [loadLogs, currentPage, debouncedSearch, dateRange, statusFilter, categoryFilter]);

  const displayedView = useMemo(() => {
    if (telemetryData.isServerPaginated) {
      return {
        logs: telemetryData.logs,
        pagination: telemetryData.pagination,
      };
    }
    return applyClientAILogsFilterAndPagination(telemetryData.logs, {
      search: debouncedSearch,
      status: statusFilter,
      category: categoryFilter,
      page: currentPage,
      pageSize: ADMIN_AI_LOGS_PAGE_SIZE,
    });
  }, [telemetryData, debouncedSearch, statusFilter, categoryFilter, currentPage]);

  const handleSearchChange = useCallback((value) => {
    setSearchInput(value);
    setCurrentPage(1);
  }, []);

  const handleDateRangeChange = useCallback((value) => {
    setDateRange(value);
    setCurrentPage(1);
  }, []);

  const handleStatusFilterChange = useCallback((value) => {
    setStatusFilter(value);
    setCurrentPage(1);
  }, []);

  const handleCategoryFilterChange = useCallback((value) => {
    setCategoryFilter(value);
    setCurrentPage(1);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setDateRange('24h');
    setStatusFilter('all');
    setCategoryFilter('all');
    setCurrentPage(1);
  }, []);

  const handleInspectLog = useCallback(async (logRow) => {
    if (!logRow) return;
    if (detailAbortRef.current) detailAbortRef.current.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setInspectedLog(logRow);
    setInspectError(null);
    setIsInspectLoading(true);

    try {
      const detailed = await adminAIUsageService.fetchAILogDetail(logRow.requestId, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (detailed) {
        setInspectedLog((prev) => ({
          ...prev,
          ...detailed,
          diagnosticSummary: detailed.diagnosticSummary || prev?.diagnosticSummary || '',
        }));
      }
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setInspectError({
        status: err?.status ?? 0,
        title: err?.title || 'Extended trace unavailable',
        message:
          err?.status === 403
            ? 'Your administrator role is not authorized to view extended diagnostic traces.'
            : err?.message || 'Extended diagnostic metadata could not be loaded from the server.',
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsInspectLoading(false);
      }
    }
  }, []);

  const handleCloseInspector = useCallback(() => {
    if (detailAbortRef.current) detailAbortRef.current.abort();
    setInspectedLog(null);
    setInspectError(null);
  }, []);

  return {
    summary: telemetryData.summary,
    providers: telemetryData.providers,
    logs: displayedView.logs,
    pagination: displayedView.pagination,
    searchInput,
    dateRange,
    statusFilter,
    categoryFilter,
    isLoading,
    isRefreshing,
    loadError,
    inspectedLog,
    isInspectLoading,
    inspectError,
    handleSearchChange,
    handleDateRangeChange,
    handleStatusFilterChange,
    handleCategoryFilterChange,
    handleResetFilters,
    setCurrentPage,
    handleInspectLog,
    handleCloseInspector,
    reloadLogs: () => loadLogs({ isManualRefresh: false }),
    refreshLogs: () => loadLogs({ isManualRefresh: true }),
  };
}
