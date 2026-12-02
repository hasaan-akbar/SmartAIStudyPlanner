import {
  AI_FAILURE_CATEGORIES,
  AI_LOG_DATE_RANGES,
  AI_LOG_STATUSES,
} from '../validations/adminAIUsageUtils';

function formatMetricCount(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return Number(value).toLocaleString('en-US');
}

function getVisiblePageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const start = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  return [start, start + 1, start + 2].filter((p) => p <= totalPages);
}

function AIStatusBadge({ status }) {
  if (status === 'Succeeded') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
        Succeeded
      </span>
    );
  }
  if (status === 'Timed Out') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm">
        Timed Out
      </span>
    );
  }
  if (status === 'Rate Limited') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm">
        Rate Limited
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-sm">
      Failed
    </span>
  );
}

function ProviderStatusPill({ provider }) {
  const pillStyle =
    provider.status === 'Operational'
      ? 'bg-soft-green text-on-soft-green'
      : provider.status === 'Degraded'
        ? 'bg-soft-amber text-on-soft-amber'
        : 'bg-soft-red text-on-soft-red';

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-background border border-border">
      <span className="font-label text-label-md text-primary-navy">{provider.name}</span>
      <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${pillStyle}`}>
        {provider.status}
      </span>
      {provider.latencyLabel ? (
        <span className="font-label text-label-sm text-text-secondary tabular-nums">
          {provider.latencyLabel}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Loading skeleton matching the Telemetry Summary Row and AI Logs Table.
 */
export function AdminAIUsageLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading AI usage and error logs">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="bg-surface border border-border rounded-md p-4 flex flex-col gap-2">
            <div className="h-3 w-28 bg-border/60 rounded animate-pulse" />
            <div className="h-7 w-24 bg-border/70 rounded animate-pulse" />
            <div className="h-3.5 w-32 bg-border/40 rounded animate-pulse" />
          </div>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3 bg-surface-subtle border-b border-border flex items-center justify-between">
          <div className="h-4 w-48 bg-border/60 rounded animate-pulse" />
          <div className="h-3.5 w-44 bg-border/40 rounded animate-pulse" />
        </div>
        <div className="p-4 flex flex-col gap-3">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="grid grid-cols-7 gap-3 py-2 border-b border-border/60 last:border-0">
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/60 rounded animate-pulse col-span-2" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Telemetry Summary Row (4 KPI Cards matching Stitch reference) + Provider Service Status Strip.
 */
export function AITelemetrySummarySection({ summary, providers, dateRange }) {
  const windowLabel = dateRange || '24h';

  return (
    <div className="flex flex-col gap-4">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="AI telemetry summary">
        <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Requests ({windowLabel})
          </span>
          <span className="font-headline text-headline-md text-primary-navy tabular-nums">
            {formatMetricCount(summary?.totalRequests)}
          </span>
          <span className="font-body text-body-sm text-text-secondary">All AI endpoints</span>
        </div>

        <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Success Rate
          </span>
          <span className="font-headline text-headline-md text-on-soft-green tabular-nums">
            {summary?.successRateLabel || '—'}
          </span>
          <span className="font-body text-body-sm text-text-secondary">
            Valid structured output
          </span>
        </div>

        <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            P95 Latency
          </span>
          <span className="font-headline text-headline-md text-primary-navy tabular-nums">
            {summary?.p95LatencyLabel || '—'}
          </span>
          <span className="font-body text-body-sm text-text-secondary">Provider round-trip</span>
        </div>

        <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Failure Events ({windowLabel})
          </span>
          <span className="font-headline text-headline-md text-error tabular-nums">
            {formatMetricCount(summary?.failureEvents)}
          </span>
          <span className="font-body text-body-sm text-text-secondary">
            Timeouts &amp; rate limits
          </span>
        </div>
      </section>

      {providers.length > 0 ? (
        <section
          className="bg-surface border border-border rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          aria-label="AI provider service status"
        >
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Provider &amp; Service Status
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {providers.map((prov) => (
              <ProviderStatusPill key={prov.id} provider={prov} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/**
 * In-Flow Operational Request Trace Panel (strictly redacted; never exposes prompts or API keys).
 */
export function AIRequestTracePanel({ log, isInspectLoading, inspectError, onClose }) {
  if (!log) return null;

  const isSuccess = log.status === 'Succeeded' && log.failureCategory === 'None';
  const categoryDisplay = isSuccess
    ? 'None (Succeeded)'
    : log.httpStatus
      ? `${log.failureCategory} (${log.httpStatus})`
      : log.failureCategory;

  return (
    <section
      id="debug-panel"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col shadow-sm"
      role="region"
      aria-labelledby="debug-title"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
            terminal
          </span>
          <h2 id="debug-title" className="font-headline text-title-sm text-primary-navy truncate">
            Operational Request Trace
          </h2>
          {isInspectLoading ? (
            <span className="font-label text-label-sm text-text-secondary">Loading trace…</span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close request trace"
          className="text-text-secondary hover:text-primary-navy p-1 rounded"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <div className="p-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-body text-body-sm">
          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Request ID</span>
            <span className="font-medium text-primary-navy tabular-nums break-all">
              {log.requestId}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">
              Provider &amp; Model
            </span>
            <span className="font-medium text-primary-navy">
              {log.provider} · {log.model}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">
              Latency &amp; Tokens
            </span>
            <span className="font-medium text-primary-navy tabular-nums">
              {log.latencyLabel} · {log.tokensLabel}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Failure Category</span>
            <span className={`font-medium ${isSuccess ? 'text-on-soft-green' : 'text-error'}`}>
              {categoryDisplay}
            </span>
          </div>
        </div>

        {inspectError ? (
          <div
            role="alert"
            className="p-3 rounded bg-soft-amber border border-border text-on-soft-amber font-body text-body-sm flex items-start gap-2"
          >
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
              info
            </span>
            <span>
              <strong>{inspectError.title}:</strong> {inspectError.message}
            </span>
          </div>
        ) : null}

        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Sanitized Diagnostic Summary
            </span>
            {log.endpoint ? (
              <span className="font-label text-label-sm text-text-secondary tabular-nums">
                {log.endpoint}
              </span>
            ) : null}
          </div>
          <p className="font-body text-body-sm text-primary-navy">
            {log.diagnosticSummary ||
              'No sanitized diagnostic narrative was attached to this telemetry entry.'}
          </p>
          <span className="font-body text-body-sm text-text-secondary">
            Privacy &amp; security note: Provider API keys, auth headers, and raw student prompt
            text are never logged or exposed in this console.
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Date, Status, and Failure Category Filter Bar matching Stitch reference.
 */
export function AILogsFilterBar({
  searchInput,
  dateRange,
  statusFilter,
  categoryFilter,
  onSearchChange,
  onDateRangeChange,
  onStatusChange,
  onCategoryChange,
  onReset,
}) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-4 flex flex-col lg:flex-row items-stretch lg:items-end gap-3"
      aria-label="Filter AI request logs"
    >
      <div className="flex-1 flex flex-col gap-1">
        <label
          htmlFor="log-search"
          className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
        >
          Search Request or Model
        </label>
        <div className="relative">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="log-search"
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search req_... or model identifier..."
            className="w-full pl-9 pr-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1 min-w-[140px]">
          <label
            htmlFor="date-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Date Range
          </label>
          <select
            id="date-filter"
            value={dateRange}
            onChange={(e) => onDateRangeChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            {AI_LOG_DATE_RANGES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[150px]">
          <label
            htmlFor="status-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Request Status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Statuses</option>
            {AI_LOG_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[170px]">
          <label
            htmlFor="category-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Failure Category
          </label>
          <select
            id="category-filter"
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Categories</option>
            {AI_FAILURE_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="h-10 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md self-end"
        >
          Reset
        </button>
      </div>
    </section>
  );
}

/**
 * AI Usage & Error Logs Table Card with empty state and pagination footer.
 */
export function AILogsTableCard({
  logs,
  pagination,
  inspectedLogId,
  onInspectLog,
  onPageChange,
  onResetFilters,
}) {
  const { page, pageSize, totalItems, totalPages } = pagination;
  const startItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, page * pageSize);
  const visiblePages = getVisiblePageNumbers(page, totalPages);

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-label="AI request and error logs table"
    >
      <div className="px-5 py-3 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-md text-primary-navy tabular-nums">
          {totalItems === 0
            ? '0 matching requests'
            : `Showing ${startItem.toLocaleString('en-US')}–${endItem.toLocaleString('en-US')} of ${totalItems.toLocaleString('en-US')} requests`}
        </span>
        <span className="font-body text-body-sm text-text-secondary">
          UTC timestamps · Sanitized telemetry
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-background">
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Timestamp (UTC)
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Provider &amp; Model
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Failure Category
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Latency
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Tokens (In / Out)
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Debug
              </th>
            </tr>
          </thead>

          {logs.length > 0 ? (
            <tbody className="divide-y divide-border font-body text-body-sm">
              {logs.map((item) => {
                const isSelected = inspectedLogId === item.id;
                return (
                  <tr
                    key={item.id}
                    className={`hover:bg-background/60 ${isSelected ? 'bg-soft-teal/25' : ''}`}
                  >
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                      {item.timestampUtc}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-medium text-primary-navy">{item.model}</span>
                        <span className="font-label text-label-sm text-text-secondary">
                          {item.provider} · {item.requestId}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <AIStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                      {item.failureCategory}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-primary-navy whitespace-nowrap tabular-nums">
                      {item.latencyLabel}
                    </td>
                    <td className="px-4 py-3 text-right text-text-secondary whitespace-nowrap tabular-nums">
                      {item.tokensLabel}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectLog(item)}
                        aria-expanded={isSelected}
                        className="font-label text-label-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded px-1"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ) : null}
        </table>
      </div>

      {logs.length === 0 ? (
        <div className="p-8 flex flex-col items-center text-center gap-2">
          <span className="font-headline text-title-md text-primary-navy">
            No matching AI log entries
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            Adjust your search query or status and failure category filters.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-1 h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Reset Filters
          </button>
        </div>
      ) : null}

      {/* Pagination Footer */}
      <div className="px-5 py-3 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          Page {page} of {totalPages}
        </span>
        <nav aria-label="AI logs pagination" className="inline-flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-sm"
          >
            Previous
          </button>
          {visiblePages.map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              aria-current={pageNum === page ? 'page' : undefined}
              className={
                pageNum === page
                  ? 'h-8 min-w-[32px] px-2.5 rounded bg-primary text-on-primary font-label text-label-sm tabular-nums'
                  : 'h-8 min-w-[32px] px-2.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-sm tabular-nums'
              }
            >
              {pageNum}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-sm"
          >
            Next
          </button>
        </nav>
      </div>
    </section>
  );
}
