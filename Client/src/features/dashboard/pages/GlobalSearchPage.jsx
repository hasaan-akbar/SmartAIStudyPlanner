import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import SearchResultList from '../components/SearchResultList';
import {
  SearchEmptyState,
  SearchErrorState,
  SearchInitialState,
  SearchLoadingSkeleton,
} from '../components/SearchStates';
import { useGlobalSearch } from '../hooks/useGlobalSearch';
import {
  MAX_SEARCH_QUERY_LENGTH,
  QUICK_SEARCH_SUGGESTIONS,
  SEARCH_CATEGORIES,
  normalizeSearchQuery,
} from '../services/searchService';

export default function GlobalSearchPage() {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const {
    query,
    category,
    showAll,
    status,
    error,
    activeQueryLabel,
    recentSearches,
    visibleGroups,
    flatItems,
    visibleCount,
    counts,
    setQuery,
    setCategory,
    applyQuickQuery,
    submitSearchNow,
    clearSearch,
    retrySearch,
    clearRecentSearches,
  } = useGlobalSearch();

  // Derive clamped selection index safely without setState inside useEffect
  const safeSelectedIndex =
    visibleCount > 0 ? Math.min(Math.max(selectedIndex, 0), visibleCount - 1) : -1;

  // Global Cmd+K / Ctrl+K shortcut to focus and select the search input
  useEffect(() => {
    const handleGlobalKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleInputKeyDown = (event) => {
    if (event.key === 'ArrowDown' && visibleCount > 0) {
      event.preventDefault();
      setSelectedIndex((prev) => {
        const current = Math.min(Math.max(prev, 0), visibleCount - 1);
        return (current + 1) % visibleCount;
      });
      return;
    }

    if (event.key === 'ArrowUp' && visibleCount > 0) {
      event.preventDefault();
      setSelectedIndex((prev) => {
        const current = Math.min(Math.max(prev, 0), visibleCount - 1);
        return (current - 1 + visibleCount) % visibleCount;
      });
      return;
    }

    if (event.key === 'Enter') {
      if (status === 'success' && safeSelectedIndex >= 0 && flatItems[safeSelectedIndex]) {
        event.preventDefault();
        navigate(flatItems[safeSelectedIndex].route);
        return;
      }
      event.preventDefault();
      submitSearchNow();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      handleClearAndFocus();
    }
  };

  const handleClearAndFocus = () => {
    setSelectedIndex(0);
    clearSearch();
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleQueryChange = (event) => {
    setSelectedIndex(0);
    setQuery(event.target.value);
  };

  const handleCategoryClick = (nextCategory) => {
    setSelectedIndex(0);
    setCategory(nextCategory);
  };

  const handleRecentClick = (recentTerm) => {
    setSelectedIndex(0);
    applyQuickQuery({ query: recentTerm, category: 'all', showAll: false });
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleSuggestionClick = (suggestion) => {
    setSelectedIndex(0);
    applyQuickQuery({
      query: suggestion.query,
      category: suggestion.category,
      showAll: suggestion.showAll,
    });
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const normalizedQuery = normalizeSearchQuery(query);
  const hasActiveCriteria = Boolean(normalizedQuery || showAll || category !== 'all');
  const activeCategoryMeta =
    SEARCH_CATEGORIES.find((cat) => cat.key === category) || SEARCH_CATEGORIES[0];

  return (
    <WorkspaceLayout
      pageTitle="Search"
      pageSubtitle="Subjects, Tasks, Exams & Sessions"
      hideHeaderSearch
      mainClassName="max-w-3xl px-4 sm:px-6 py-6 lg:py-8 gap-5"
    >
      {/* Prominent Search Field */}
      <section className="flex flex-col gap-3" aria-label="Global search">
        <h1 className="font-headline text-headline-md text-primary-navy">
          Search your workspace
        </h1>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitSearchNow();
          }}
          role="search"
          className="relative flex items-center"
        >
          <span
            className="material-symbols-outlined text-[20px] text-text-secondary absolute left-3.5 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            ref={inputRef}
            id="global-search-input"
            type="search"
            value={query}
            maxLength={MAX_SEARCH_QUERY_LENGTH}
            onChange={handleQueryChange}
            onKeyDown={handleInputKeyDown}
            placeholder="Search subjects, tasks, exams, or study sessions..."
            aria-label="Search subjects, tasks, exams, or study sessions"
            autoComplete="off"
            className="w-full h-12 pl-11 pr-28 rounded-md border border-border bg-surface font-body text-body-md text-primary-navy placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <div className="absolute right-2.5 flex items-center gap-1.5">
            {hasActiveCriteria && (
              <button
                id="clear-search-btn"
                type="button"
                onClick={handleClearAndFocus}
                aria-label="Clear search"
                className="h-7 px-2 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle font-label text-label-sm cursor-pointer transition-colors duration-state-change"
              >
                Clear
              </button>
            )}
            <kbd
              title="Press Ctrl+K or Cmd+K to focus search"
              className="hidden sm:inline-flex items-center h-7 px-2 rounded border border-border bg-surface-subtle font-label text-label-sm text-text-secondary"
            >
              ⌘K
            </kbd>
          </div>
        </form>

        {/* Category Filters, Recent Searches & Quick Suggestions */}
        <div className="flex flex-col gap-2">
          {/* Category Filter Pills */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter results by category"
          >
            <span className="font-label text-label-sm text-text-secondary">Filter:</span>
            {SEARCH_CATEGORIES.map((cat) => {
              const isActive = category === cat.key;
              const showCount = status === 'success' && typeof counts[cat.key] === 'number';
              return (
                <button
                  key={cat.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleCategoryClick(cat.key)}
                  className={`h-7 px-2.5 rounded-full font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-state-change ${
                    isActive
                      ? 'bg-soft-teal text-primary-navy hover:bg-primary hover:text-on-primary'
                      : 'bg-surface border border-border text-primary-navy hover:bg-surface-subtle'
                  }`}
                >
                  <span>{cat.label}</span>
                  {showCount && (
                    <span className="tabular-nums opacity-80">{counts[cat.key]}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Recent Searches (user's own session search history) */}
          {recentSearches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-sm text-text-secondary">Recent:</span>
              {recentSearches.map((term) => {
                const isCurrent =
                  normalizedQuery.toLowerCase() === term.toLowerCase();
                return (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleRecentClick(term)}
                    className={`quick-query-btn h-7 px-2.5 rounded-full font-label text-label-sm cursor-pointer transition-colors duration-state-change ${
                      isCurrent
                        ? 'bg-soft-teal text-primary-navy hover:bg-primary hover:text-on-primary'
                        : 'bg-surface border border-border text-primary-navy hover:bg-surface-subtle'
                    }`}
                  >
                    {term}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={clearRecentSearches}
                className="h-7 px-2 rounded text-text-muted hover:text-primary-navy font-label text-label-sm cursor-pointer"
              >
                Clear history
              </button>
            </div>
          )}

          {/* Quick Suggestions */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label text-label-sm text-text-secondary">Suggestions:</span>
            {QUICK_SEARCH_SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion.key}
                type="button"
                onClick={() => handleSuggestionClick(suggestion)}
                className="quick-query-btn h-7 px-2.5 rounded bg-surface-subtle text-text-secondary hover:text-primary-navy font-label text-label-sm cursor-pointer transition-colors duration-state-change"
              >
                {suggestion.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Dynamic Search Workspace States */}
      {status === 'loading' && <SearchLoadingSkeleton />}

      {status === 'idle' && (
        <SearchInitialState
          onShowAll={() =>
            applyQuickQuery({ query: '', category, showAll: true })
          }
        />
      )}

      {status === 'error' && (
        <SearchErrorState
          error={error}
          onRetry={retrySearch}
          onClearSearch={handleClearAndFocus}
        />
      )}

      {status === 'success' && visibleCount > 0 && (
        <SearchResultList
          visibleGroups={visibleGroups}
          visibleCount={visibleCount}
          selectedIndex={safeSelectedIndex}
          onSelectIndex={setSelectedIndex}
        />
      )}

      {status === 'success' && visibleCount === 0 && (
        <SearchEmptyState
          query={activeQueryLabel || normalizedQuery}
          category={category}
          categoryLabel={activeCategoryMeta.label}
          onClearSearch={handleClearAndFocus}
          onResetCategory={() => handleCategoryClick('all')}
        />
      )}
    </WorkspaceLayout>
  );
}
