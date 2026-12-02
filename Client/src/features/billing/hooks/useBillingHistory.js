import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { BILLING_INVALIDATE_EVENT, billingService } from '../services/billingService';
import {
  BILLING_HISTORY_PAGE_SIZE,
  applyClientFilterAndPagination,
  filterOwnedTransactions,
} from '../validations/billingHistoryUtils';

const INITIAL_HISTORY = {
  transactions: [],
  isServerPaginated: true,
  pagination: {
    page: 1,
    pageSize: BILLING_HISTORY_PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
  },
};

/**
 * Stateful hook for Screen 46 — Billing History (`/billing/history`).
 * Loads authenticated user's transactions from the backend with status filtering,
 * pagination, defensive ownership isolation, and verified invoice/receipt access.
 */
export function useBillingHistory() {
  const { user } = useAuth();
  const currentUserId = user?.id ?? null;

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [historyData, setHistoryData] = useState(INITIAL_HISTORY);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [activeReceiptId, setActiveReceiptId] = useState(null);
  const [receiptBanner, setReceiptBanner] = useState('');
  const [receiptError, setReceiptError] = useState(null);

  const abortRef = useRef(null);

  const loadTransactions = useCallback(
    async ({ page = currentPage, status = statusFilter } = {}) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setLoadError(null);

      try {
        const result = await billingService.fetchBillingTransactions({
          page,
          pageSize: BILLING_HISTORY_PAGE_SIZE,
          status,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setHistoryData(result);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setHistoryData(INITIAL_HISTORY);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'BILLING_HISTORY_LOAD_FAILED',
          title: err?.title || 'Unable to load billing history',
          message:
            err?.message ||
            'Could not retrieve your billing transactions from the server. No placeholder records are shown.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [currentPage, statusFilter]
  );

  useEffect(() => {
    loadTransactions({ page: currentPage, status: statusFilter });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadTransactions, currentPage, statusFilter]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleInvalidate = () => {
      loadTransactions({ page: currentPage, status: statusFilter });
    };
    window.addEventListener(BILLING_INVALIDATE_EVENT, handleInvalidate);
    return () => {
      window.removeEventListener(BILLING_INVALIDATE_EVENT, handleInvalidate);
    };
  }, [loadTransactions, currentPage, statusFilter]);

  const { transactions, pagination } = useMemo(() => {
    const { ownedTransactions, excludedCrossUserCount } = filterOwnedTransactions(
      historyData.transactions,
      currentUserId
    );

    if (historyData.isServerPaginated) {
      const adjustedTotal = Math.max(
        ownedTransactions.length,
        (historyData.pagination?.totalItems ?? ownedTransactions.length) - excludedCrossUserCount
      );
      const safePageSize = historyData.pagination?.pageSize || BILLING_HISTORY_PAGE_SIZE;
      const safeTotalPages = Math.max(
        1,
        excludedCrossUserCount > 0
          ? Math.ceil(adjustedTotal / safePageSize)
          : historyData.pagination?.totalPages || Math.ceil(adjustedTotal / safePageSize)
      );

      return {
        transactions: ownedTransactions,
        pagination: {
          page: Math.min(safeTotalPages, Math.max(1, historyData.pagination?.page || currentPage)),
          pageSize: safePageSize,
          totalItems: adjustedTotal,
          totalPages: safeTotalPages,
        },
      };
    }

    const clientPaged = applyClientFilterAndPagination(ownedTransactions, {
      statusFilter,
      page: currentPage,
      pageSize: BILLING_HISTORY_PAGE_SIZE,
    });
    return {
      transactions: clientPaged.items,
      pagination: clientPaged.pagination,
    };
  }, [historyData, currentUserId, statusFilter, currentPage]);

  const changeStatusFilter = useCallback((nextStatus) => {
    setStatusFilter(nextStatus);
    setCurrentPage(1);
    setReceiptBanner('');
    setReceiptError(null);
  }, []);

  const goToPage = useCallback((nextPage) => {
    setCurrentPage((prev) => {
      const safeTarget = Math.max(1, Number(nextPage) || 1);
      return safeTarget === prev ? prev : safeTarget;
    });
  }, []);

  const openReceipt = useCallback(async (transaction) => {
    if (!transaction) return;
    setReceiptBanner('');
    setReceiptError(null);

    if (!transaction.receiptAvailable) {
      setReceiptError({
        status: 404,
        title: 'Receipt unavailable',
        message: `No verified invoice or receipt is available for ${transaction.invoiceNumber}.`,
      });
      return;
    }

    if (transaction.receiptUrl) {
      if (typeof window !== 'undefined') {
        window.open(transaction.receiptUrl, '_blank', 'noopener,noreferrer');
      }
      setReceiptBanner(
        `Invoice ${transaction.invoiceNumber} receipt opened via your verified billing portal.`
      );
      return;
    }

    setActiveReceiptId(transaction.id);
    try {
      const { receiptUrl } = await billingService.fetchTransactionReceipt(transaction.id);
      if (typeof window !== 'undefined') {
        window.open(receiptUrl, '_blank', 'noopener,noreferrer');
      }
      setReceiptBanner(
        `Invoice ${transaction.invoiceNumber} receipt opened via your verified billing portal.`
      );
    } catch (err) {
      setReceiptError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to open receipt',
        message:
          err?.message ||
          `Could not retrieve a verified receipt link for invoice ${transaction.invoiceNumber}.`,
        requestId: err?.requestId || null,
      });
    } finally {
      setActiveReceiptId(null);
    }
  }, []);

  const dismissReceiptBanner = useCallback(() => {
    setReceiptBanner('');
  }, []);

  const dismissReceiptError = useCallback(() => {
    setReceiptError(null);
  }, []);

  return {
    statusFilter,
    transactions,
    pagination,
    isLoading,
    loadError,
    activeReceiptId,
    receiptBanner,
    receiptError,
    changeStatusFilter,
    goToPage,
    openReceipt,
    dismissReceiptBanner,
    dismissReceiptError,
    reloadHistory: () => loadTransactions({ page: currentPage, status: statusFilter }),
  };
}
