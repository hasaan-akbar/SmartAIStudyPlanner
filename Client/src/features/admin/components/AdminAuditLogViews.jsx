import { Link } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../../app/constants/routes';

function getVisiblePageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const start = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  return [start, start + 1, start + 2].filter((p) => p <= totalPages);
}

/**
 * Loading skeleton matching the Search Bar and Chronological Audit Log Table.
 */
export function AdminAuditLogLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading administrative audit log">
      <div className="bg-surface border border-border rounded-md p-4 flex flex-col lg:flex-row gap-3">
        <div className="h-10 flex-1 bg-border/60 rounded animate-pulse" />
        <div className="h-10 w-44 bg-border/50 rounded animate-pulse" />
        <div className="h-10 w-44 bg-border/50 rounded animate-pulse" />
      </div>

      <div className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3 bg-surface-subtle border-b border-border flex items-center justify-between">
          <div className="h-4 w-52 bg-border/60 rounded animate-pulse" />
          <div className="h-3.5 w-36 bg-border/40 rounded animate-pulse" />
        </div>
        <div className="p-4 flex flex-col gap-3">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="grid grid-cols-7 gap-3 py-2 border-b border-border/60 last:border-0">
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/60 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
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
 * Detailed Metadata Inspection Panel (strictly read-only, matching Stitch reference).
 */
export function AuditMetadataInspectorPanel({ record, isInspectLoading, inspectError, onClose }) {
  if (!record) return null;

  const isUserTarget =
    record.targetType === 'User Account' &&
    record.targetRef &&
    record.targetRef !== '—' &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(record.targetRef);

  return (
    <section
      id="metadata-panel"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col shadow-sm"
      role="region"
      aria-labelledby="meta-title"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
            fact_check
          </span>
          <h2 id="meta-title" className="font-headline text-title-sm text-primary-navy truncate">
            Audit Record Metadata Inspection
          </h2>
          {isInspectLoading ? (
            <span className="font-label text-label-sm text-text-secondary">Loading metadata…</span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close metadata inspection"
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
            <span className="font-label text-label-sm text-text-secondary">Audit Event ID</span>
            <span className="font-medium text-primary-navy tabular-nums break-all">{record.id}</span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">
              Administrative Actor
            </span>
            <span className="font-medium text-primary-navy">
              {record.actorName}
              {record.actorId && record.actorId !== '—' ? ` (${record.actorId})` : ''}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">
              Target Type &amp; Ref
            </span>
            <span className="font-medium text-primary-navy break-all">
              {record.targetType} ·{' '}
              {isUserTarget ? (
                <Link
                  to={`${ADMIN_ROUTES.USERS}/${encodeURIComponent(record.targetRef)}`}
                  className="text-primary hover:underline"
                >
                  {record.targetRef}
                </Link>
              ) : (
                record.targetRef
              )}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Timestamp (UTC)</span>
            <span className="font-medium text-primary-navy tabular-nums">
              {record.fullTimestampUtc}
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
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Recorded Reason &amp; State Transition
          </span>
          <p className="font-body text-body-sm text-primary-navy">
            {record.detail || 'No extended state transition metadata recorded for this audit event.'}
          </p>
          <span className="font-body text-body-sm text-text-secondary">
            Verification:{' '}
            {record.verificationSummary ||
              'Backend-enforced append-only audit record · Read-only inspection'}
            {record.integrityHash ? ` · Hash: ${record.integrityHash}` : ''}
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Search & Filter Bar matching the Stitch reference controls.
 */
export function AuditLogFilterBar({
  searchInput,
  targetTypeFilter,
  actorFilter,
  availableTargetTypes,
  availableActors,
  onSearchChange,
  onTargetTypeChange,
  onActorChange,
  onReset,
}) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-4 flex flex-col lg:flex-row items-stretch lg:items-end gap-3"
      aria-label="Search and filter audit records"
    >
      <div className="flex-1 flex flex-col gap-1">
        <label
          htmlFor="audit-search"
          className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
        >
          Search Audit Records
        </label>
        <div className="relative">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="audit-search"
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search actor, target reference, or reason..."
            className="w-full pl-9 pr-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1 min-w-[170px]">
          <label
            htmlFor="target-type-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Target Type
          </label>
          <select
            id="target-type-filter"
            value={targetTypeFilter}
            onChange={(e) => onTargetTypeChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Target Types</option>
            {availableTargetTypes.map((typeOption) => (
              <option key={typeOption} value={typeOption}>
                {typeOption}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[170px]">
          <label
            htmlFor="actor-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Actor
          </label>
          <select
            id="actor-filter"
            value={actorFilter}
            onChange={(e) => onActorChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Administrators</option>
            {availableActors.map((actorName) => (
              <option key={actorName} value={actorName}>
                {actorName}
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
 * Chronological Read-Only Audit Log Table Card with empty state and accessible pagination.
 */
export function AuditLogTableCard({
  records,
  pagination,
  inspectedRecordId,
  onInspectRecord,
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
      aria-label="Chronological audit log table"
    >
      <div className="px-5 py-3 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-md text-primary-navy tabular-nums">
          {totalItems === 0
            ? '0 matching audit records'
            : `Showing ${startItem.toLocaleString('en-US')}–${endItem.toLocaleString('en-US')} of ${totalItems.toLocaleString('en-US')} audit records`}
        </span>
        <span className="font-body text-body-sm text-text-secondary">
          Sorted newest first (UTC)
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
                Administrative Actor
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Action Performed
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Target Type
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Target Ref
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Reason
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Metadata
              </th>
            </tr>
          </thead>

          {records.length > 0 ? (
            <tbody className="divide-y divide-border font-body text-body-sm">
              {records.map((rec) => {
                const isSelected = inspectedRecordId === rec.id;
                return (
                  <tr
                    key={rec.id}
                    className={`hover:bg-background/60 ${isSelected ? 'bg-soft-teal/25' : ''}`}
                  >
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                      {rec.timestampUtc}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="font-medium text-primary-navy">{rec.actorName}</span>
                        <span className="font-label text-label-sm text-text-secondary">
                          {rec.actorId}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                      {rec.action}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm">
                        {rec.targetType}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                      {rec.targetRef}
                    </td>
                    <td
                      className="px-4 py-3 text-text-secondary max-w-[220px] truncate"
                      title={rec.reason}
                    >
                      {rec.reason}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectRecord(rec)}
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

      {records.length === 0 ? (
        <div className="p-8 flex flex-col items-center text-center gap-2">
          <span className="font-headline text-title-md text-primary-navy">
            No matching audit records
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            Adjust your search query or actor and target type filters.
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
        <nav aria-label="Audit log pagination" className="inline-flex items-center gap-1.5">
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
