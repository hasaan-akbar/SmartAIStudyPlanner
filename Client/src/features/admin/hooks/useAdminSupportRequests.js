import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { SUPPORT_INQUIRY_CATEGORIES } from '../../dashboard/validations/supportValidation';
import { isAuthorizedAdminUser } from '../services/adminAuthService';
import { adminSupportService } from '../services/adminSupportService';
import {
  ADMIN_SUPPORT_PAGE_SIZE,
  applyClientSupportFilterAndPagination,
  validateSupportTriageUpdate,
} from '../validations/adminSupportUtils';

const INITIAL_QUEUE = {
  summary: {
    openCount: null,
    inProgressCount: null,
    resolved7dCount: null,
  },
  tickets: [],
  isServerPaginated: true,
  pagination: {
    page: 1,
    pageSize: ADMIN_SUPPORT_PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  },
};

/**
 * Stateful hook for Screen 63 — Admin Support Requests (`/admin/support`).
 * Connects directly to submitted student support tickets with search, filtering, pagination,
 * detail inspection, assignment, and audited status transitions.
 */
export function useAdminSupportRequests() {
  const { user: currentAdmin } = useAuth();
  const canTriageTickets = isAuthorizedAdminUser(currentAdmin);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [queueData, setQueueData] = useState(INITIAL_QUEUE);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);

  const [triageNote, setTriageNote] = useState('');
  const [triageNoteError, setTriageNoteError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusToast, setStatusToast] = useState('');
  const [updateError, setUpdateError] = useState(null);

  const listAbortRef = useRef(null);
  const detailAbortRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadQueue = useCallback(
    async ({
      page = currentPage,
      search = debouncedSearch,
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
        const result = await adminSupportService.fetchSupportRequests({
          page,
          pageSize: ADMIN_SUPPORT_PAGE_SIZE,
          search,
          status,
          category,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!result) {
          setQueueData(INITIAL_QUEUE);
          setSelectedTicketId(null);
          setSelectedTicketDetail(null);
          setLoadError({
            status: 503,
            code: 'SUPPORT_QUEUE_UNAVAILABLE',
            title: 'Support request queue unavailable',
            message:
              'The administration server did not return a readable support ticket queue. No placeholder inquiries are displayed.',
          });
          return;
        }

        setQueueData(result);
        setLoadError(null);
        setSelectedTicketId((prev) => {
          if (prev && result.tickets.some((t) => t.id === prev || t.ticketId === prev)) {
            return prev;
          }
          return result.tickets[0]?.id ?? null;
        });
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setQueueData(INITIAL_QUEUE);
        setSelectedTicketId(null);
        setSelectedTicketDetail(null);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ADMIN_SUPPORT_LOAD_FAILED',
          title: err?.title || 'Unable to load support requests',
          message:
            err?.message ||
            'Could not retrieve submitted student support requests from the protected administration API.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [currentPage, debouncedSearch, statusFilter, categoryFilter]
  );

  useEffect(() => {
    loadQueue({
      page: currentPage,
      search: debouncedSearch,
      status: statusFilter,
      category: categoryFilter,
      isManualRefresh: false,
    });
    return () => {
      if (listAbortRef.current) listAbortRef.current.abort();
      if (detailAbortRef.current) detailAbortRef.current.abort();
    };
  }, [loadQueue, currentPage, debouncedSearch, statusFilter, categoryFilter]);

  const displayedView = useMemo(() => {
    if (queueData.isServerPaginated) {
      return {
        tickets: queueData.tickets,
        pagination: queueData.pagination,
      };
    }
    return applyClientSupportFilterAndPagination(queueData.tickets, {
      search: debouncedSearch,
      status: statusFilter,
      category: categoryFilter,
      page: currentPage,
      pageSize: ADMIN_SUPPORT_PAGE_SIZE,
    });
  }, [queueData, debouncedSearch, statusFilter, categoryFilter, currentPage]);

  const activeTicketFromList = useMemo(() => {
    if (!displayedView.tickets.length) return null;
    return (
      displayedView.tickets.find(
        (t) => t.id === selectedTicketId || t.ticketId === selectedTicketId
      ) || displayedView.tickets[0]
    );
  }, [displayedView.tickets, selectedTicketId]);

  const selectedTicket = useMemo(() => {
    if (!activeTicketFromList) return null;
    if (
      selectedTicketDetail &&
      (selectedTicketDetail.id === activeTicketFromList.id ||
        selectedTicketDetail.ticketId === activeTicketFromList.ticketId)
    ) {
      return { ...activeTicketFromList, ...selectedTicketDetail };
    }
    return activeTicketFromList;
  }, [activeTicketFromList, selectedTicketDetail]);

  const availableCategories = useMemo(() => {
    const map = new Map(SUPPORT_INQUIRY_CATEGORIES.map((c) => [c.value, c.label]));
    for (const t of queueData.tickets) {
      if (t.categoryCode && !map.has(t.categoryCode)) {
        map.set(t.categoryCode, t.categoryLabel);
      }
    }
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [queueData.tickets]);

  const handleSelectTicket = useCallback(async (ticket) => {
    if (!ticket) return;
    if (detailAbortRef.current) detailAbortRef.current.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setSelectedTicketId(ticket.id);
    setSelectedTicketDetail(ticket);
    setTriageNote(ticket.internalNote || '');
    setTriageNoteError('');
    setStatusToast('');
    setUpdateError(null);
    setIsDetailLoading(true);

    try {
      const detailed = await adminSupportService.fetchSupportRequestDetail(ticket.ticketId, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (detailed) {
        setSelectedTicketDetail(detailed);
        setTriageNote(detailed.internalNote || '');
      }
    } catch {
      // Keep list row details gracefully if optional detail sub-endpoint is unavailable.
    } finally {
      if (!controller.signal.aborted) {
        setIsDetailLoading(false);
      }
    }
  }, []);

  const handleStatusUpdate = useCallback(
    async (nextStatus) => {
      if (!canTriageTickets || !selectedTicket || isUpdating) return;

      const validation = validateSupportTriageUpdate({
        currentStatus: selectedTicket.status,
        nextStatus,
        triageNote,
      });

      if (!validation.isValid) {
        setTriageNoteError(validation.error);
        return;
      }

      setIsUpdating(true);
      setTriageNoteError('');
      setUpdateError(null);
      setStatusToast('');

      try {
        const updated = await adminSupportService.updateSupportRequest(selectedTicket.ticketId, {
          ...validation.payload,
          ...(nextStatus === 'In Progress' && !selectedTicket.assignedTo && currentAdmin?.id
            ? { assigned_to: String(currentAdmin.id) }
            : {}),
        });

        setStatusToast(`${selectedTicket.ticketId} marked as ${nextStatus} and logged.`);
        if (updated) {
          setSelectedTicketDetail(updated);
        }
        setTriageNote('');
        await loadQueue({ isManualRefresh: true });
      } catch (err) {
        setUpdateError({
          status: err?.status ?? 0,
          title: err?.title || 'Unable to update support request',
          message:
            err?.message ||
            'The administration server could not persist this status update. Ticket status remains unchanged.',
          requestId: err?.requestId || null,
        });
      } finally {
        setIsUpdating(false);
      }
    },
    [canTriageTickets, selectedTicket, isUpdating, triageNote, currentAdmin, loadQueue]
  );

  const handleAssignToSelf = useCallback(async () => {
    if (!canTriageTickets || !selectedTicket || isUpdating || !currentAdmin?.id) return;

    setIsUpdating(true);
    setUpdateError(null);
    setStatusToast('');

    try {
      const updated = await adminSupportService.updateSupportRequest(selectedTicket.ticketId, {
        assigned_to: String(currentAdmin.id),
        status: selectedTicket.status === 'Open' ? 'IN_PROGRESS' : selectedTicket.status.toUpperCase().replace(/\s+/g, '_'),
        ...(triageNote.trim() ? { triage_note: triageNote.trim() } : {}),
      });
      setStatusToast(`${selectedTicket.ticketId} assigned to you and logged.`);
      if (updated) setSelectedTicketDetail(updated);
      await loadQueue({ isManualRefresh: true });
    } catch (err) {
      setUpdateError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to assign support request',
        message:
          err?.message ||
          'The administration server could not persist ticket assignment.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsUpdating(false);
    }
  }, [canTriageTickets, selectedTicket, isUpdating, currentAdmin, triageNote, loadQueue]);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setCurrentPage(1);
  }, []);

  return {
    canTriageTickets,
    summary: queueData.summary,
    tickets: displayedView.tickets,
    pagination: displayedView.pagination,
    availableCategories,
    selectedTicket,
    isDetailLoading,
    searchInput,
    statusFilter,
    categoryFilter,
    triageNote,
    triageNoteError,
    isLoading,
    isRefreshing,
    loadError,
    isUpdating,
    statusToast,
    updateError,
    handleSearchChange: (val) => {
      setSearchInput(val);
      setCurrentPage(1);
    },
    handleStatusFilterChange: (val) => {
      setStatusFilter(val);
      setCurrentPage(1);
    },
    handleCategoryFilterChange: (val) => {
      setCategoryFilter(val);
      setCurrentPage(1);
    },
    handleResetFilters,
    setCurrentPage,
    handleSelectTicket,
    handleTriageNoteChange: (val) => {
      setTriageNote(val);
      setTriageNoteError('');
      setUpdateError(null);
    },
    handleStatusUpdate,
    handleAssignToSelf,
    reloadQueue: () => loadQueue({ isManualRefresh: false }),
    refreshQueue: () => loadQueue({ isManualRefresh: true }),
  };
}
