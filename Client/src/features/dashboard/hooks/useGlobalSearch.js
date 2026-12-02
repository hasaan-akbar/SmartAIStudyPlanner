import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  clearRecentSearches,
  filterSearchGroups,
  loadRecentSearches,
  normalizeCategory,
  normalizeSearchQuery,
  saveRecentSearch,
  searchService,
} from '../services/searchService';

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Manages debounced global search execution, URL query-param synchronization (?q=&type=&all=),
 * AbortController request cancellation, recent search history, and category filtering.
 */
export function useGlobalSearch() {
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') ?? '';
  const initialCategory = normalizeCategory(searchParams.get('type'));
  const initialShowAll = searchParams.get('all') === '1';

  const [query, setQueryState] = useState(initialQuery);
  const [category, setCategoryState] = useState(initialCategory);
  const [showAll, setShowAllState] = useState(initialShowAll);
  const [recentSearches, setRecentSearches] = useState(() => loadRecentSearches());

  const [results, setResults] = useState(null);
  const [status, setStatus] = useState(() =>
    normalizeSearchQuery(initialQuery) || initialShowAll ? 'loading' : 'idle'
  );
  const [error, setError] = useState(null);
  const [activeQueryLabel, setActiveQueryLabel] = useState(normalizeSearchQuery(initialQuery));
  const [searchNonce, setSearchNonce] = useState(0);

  const abortControllerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  // First load from URL params or explicit click/submit should run immediately (0ms)
  const immediateNextRef = useRef(Boolean(normalizeSearchQuery(initialQuery) || initialShowAll));

  const syncUrlParams = useCallback(
    (nextQuery, nextCategory, nextShowAll) => {
      const next = new URLSearchParams();
      const trimmed = normalizeSearchQuery(nextQuery);
      if (trimmed) next.set('q', trimmed);
      if (nextCategory && nextCategory !== 'all') next.set('type', nextCategory);
      if (!trimmed && nextShowAll) next.set('all', '1');
      setSearchParams(next, { replace: true });
    },
    [setSearchParams]
  );

  const executeSearch = useCallback(async ({ q, cat, all, recordRecent = true }) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const cleanQuery = normalizeSearchQuery(q);
    const cleanCategory = normalizeCategory(cat);

    if (!cleanQuery && !all) {
      setStatus('idle');
      setResults(null);
      setError(null);
      setActiveQueryLabel('');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStatus('loading');
    setError(null);
    setActiveQueryLabel(cleanQuery);

    if (recordRecent && cleanQuery) {
      setRecentSearches((prev) => saveRecentSearch(cleanQuery, prev));
    }

    try {
      const normalized = await searchService.searchWorkspace({
        query: cleanQuery,
        category: cleanCategory,
        showAll: all,
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      setResults(normalized);
      setStatus('success');
      setError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;

      setResults(null);
      setStatus('error');
      setError({
        status: err?.status ?? 0,
        code: err?.code || 'SEARCH_FAILED',
        title: err?.title || 'Unable to complete search',
        message:
          err?.message ||
          'We could not retrieve matching items from your workspace right now. Please try again.',
        requestId: err?.requestId || null,
      });
    }
  }, []);

  // Single reactive effect for debounced typing + immediate triggers (URL load, submit, quick pills, retry)
  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const cleanQuery = normalizeSearchQuery(query);
    if (!cleanQuery && !showAll) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      return undefined;
    }

    const delayMs = immediateNextRef.current ? 0 : SEARCH_DEBOUNCE_MS;
    immediateNextRef.current = false;

    debounceTimerRef.current = setTimeout(() => {
      executeSearch({ q: cleanQuery, cat: category, all: showAll, recordRecent: true });
    }, delayMs);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [query, category, showAll, searchNonce, executeSearch]);

  // Abort any in-flight search request on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  const setQuery = useCallback(
    (nextValue) => {
      const nextStr = String(nextValue ?? '');
      const clean = normalizeSearchQuery(nextStr);
      const nextShowAll = clean ? false : showAll;

      immediateNextRef.current = false;
      setQueryState(nextStr);
      if (clean) {
        setShowAllState(false);
        setStatus('loading');
        setError(null);
      } else if (!nextShowAll) {
        setStatus('idle');
        setResults(null);
        setError(null);
        setActiveQueryLabel('');
      }
      syncUrlParams(nextStr, category, nextShowAll);
    },
    [category, showAll, syncUrlParams]
  );

  const setCategory = useCallback(
    (nextCategory) => {
      const cleanCat = normalizeCategory(nextCategory);
      immediateNextRef.current = true;
      setCategoryState(cleanCat);
      syncUrlParams(query, cleanCat, showAll);
    },
    [query, showAll, syncUrlParams]
  );

  const applyQuickQuery = useCallback(
    ({ query: nextQuery = '', category: nextCategory = 'all', showAll: nextShowAll = false }) => {
      const cleanCat = normalizeCategory(nextCategory);
      const wantsAll = Boolean(nextShowAll);
      immediateNextRef.current = true;
      setQueryState(nextQuery);
      setCategoryState(cleanCat);
      setShowAllState(wantsAll);
      setStatus(normalizeSearchQuery(nextQuery) || wantsAll ? 'loading' : 'idle');
      setError(null);
      syncUrlParams(nextQuery, cleanCat, wantsAll);
      setSearchNonce((n) => n + 1);
    },
    [syncUrlParams]
  );

  const submitSearchNow = useCallback(() => {
    const clean = normalizeSearchQuery(query);
    if (!clean && !showAll) return;
    immediateNextRef.current = true;
    setStatus('loading');
    setError(null);
    setSearchNonce((n) => n + 1);
  }, [query, showAll]);

  const clearSearch = useCallback(() => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (abortControllerRef.current) abortControllerRef.current.abort();

    immediateNextRef.current = false;
    setQueryState('');
    setCategoryState('all');
    setShowAllState(false);
    setResults(null);
    setError(null);
    setActiveQueryLabel('');
    setStatus('idle');
    syncUrlParams('', 'all', false);
  }, [syncUrlParams]);

  const retrySearch = useCallback(() => {
    immediateNextRef.current = true;
    setStatus('loading');
    setError(null);
    setSearchNonce((n) => n + 1);
  }, []);

  const handleClearRecent = useCallback(() => {
    setRecentSearches(clearRecentSearches());
  }, []);

  const filtered = useMemo(
    () => filterSearchGroups(results, category),
    [results, category]
  );

  return {
    query,
    category,
    showAll,
    status,
    error,
    results,
    activeQueryLabel,
    recentSearches,
    visibleGroups: filtered.visibleGroups,
    flatItems: filtered.flatItems,
    visibleCount: filtered.visibleCount,
    counts: results?.counts ?? { all: 0, subjects: 0, tasks: 0, exams: 0, sessions: 0 },
    setQuery,
    setCategory,
    applyQuickQuery,
    submitSearchNow,
    clearSearch,
    retrySearch,
    clearRecentSearches: handleClearRecent,
  };
}
