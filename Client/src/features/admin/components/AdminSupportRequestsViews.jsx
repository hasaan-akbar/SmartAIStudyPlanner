import { Link } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../../app/constants/routes';
import { SUPPORT_TICKET_STATUSES } from '../validations/adminSupportUtils';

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

function TicketStatusBadge({ status }) {
  if (status === 'Open') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm">
        Open
      </span>
    );
  }
  if (status === 'In Progress') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
        In Progress
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
      Resolved
    </span>
  );
}

/**
 * Loading skeleton matching the 3 Status Summary Cards and 12-col Split Workspace.
 */
export function AdminSupportLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading support requests">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="bg-surface border border-border rounded-md p-4 flex items-center justify-between">
            <div className="flex flex-col gap-2">
              <div className="h-3 w-28 bg-border/60 rounded animate-pulse" />
              <div className="h-7 w-14 bg-border/70 rounded animate-pulse" />
            </div>
            <div className="h-5 w-20 bg-border/50 rounded-full animate-pulse" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-surface border border-border rounded-md overflow-hidden p-4 flex flex-col gap-3">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="grid grid-cols-5 gap-3 py-2 border-b border-border/60 last:border-0">
              <div className="h-4 bg-border/60 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/60 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
              <div className="h-5 bg-border/50 rounded-full animate-pulse" />
            </div>
          ))}
        </div>
        <div className="xl:col-span-5 bg-surface border border-border rounded-md p-5 flex flex-col gap-4">
          <div className="h-5 w-48 bg-border/60 rounded animate-pulse" />
          <div className="h-12 w-full bg-border/40 rounded animate-pulse" />
          <div className="h-24 w-full bg-border/40 rounded animate-pulse" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-9 bg-border/50 rounded animate-pulse" />
            <div className="h-9 bg-border/50 rounded animate-pulse" />
            <div className="h-9 bg-border/60 rounded animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 3 Status Summary Cards matching Stitch reference.
 */
export function SupportQueueSummaryStrip({ summary }) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Ticket queue summary">
      <div className="bg-surface border border-border rounded-md p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Open Requests
          </span>
          <span className="font-headline text-headline-md text-primary-navy tabular-nums">
            {formatMetricCount(summary?.openCount)}
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm">
          Needs Triage
        </span>
      </div>

      <div className="bg-surface border border-border rounded-md p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            In Progress
          </span>
          <span className="font-headline text-headline-md text-primary-navy tabular-nums">
            {formatMetricCount(summary?.inProgressCount)}
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
          Assigned
        </span>
      </div>

      <div className="bg-surface border border-border rounded-md p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Resolved (7d)
          </span>
          <span className="font-headline text-headline-md text-primary-navy tabular-nums">
            {formatMetricCount(summary?.resolved7dCount)}
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
          Closed
        </span>
      </div>
    </section>
  );
}

/**
 * Search & Filter Bar matching Stitch reference.
 */
export function SupportQueueFilterBar({
  searchInput,
  statusFilter,
  categoryFilter,
  availableCategories,
  onSearchChange,
  onStatusChange,
  onCategoryChange,
  onReset,
}) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-4 flex flex-col lg:flex-row items-stretch lg:items-end gap-3"
      aria-label="Search and filter support requests"
    >
      <div className="flex-1 flex flex-col gap-1">
        <label
          htmlFor="ticket-search"
          className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
        >
          Search Tickets
        </label>
        <div className="relative">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="ticket-search"
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search SUP-..., usr_..., or subject..."
            className="w-full pl-9 pr-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1 min-w-[150px]">
          <label
            htmlFor="status-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => onStatusChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Statuses</option>
            {SUPPORT_TICKET_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[190px]">
          <label
            htmlFor="category-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Category
          </label>
          <select
            id="category-filter"
            value={categoryFilter}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Categories</option>
            {availableCategories.map((cat) => (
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
 * Ticket Queue Table (7 cols) with selection highlight, empty state, and pagination footer.
 */
export function SupportQueueTableCard({
  tickets,
  pagination,
  selectedTicketId,
  onSelectTicket,
  onPageChange,
  onResetFilters,
}) {
  const { page, totalItems, totalPages } = pagination;
  const visiblePages = getVisiblePageNumbers(page, totalPages);

  return (
    <div className="xl:col-span-7 bg-surface border border-border rounded-md overflow-hidden flex flex-col">
      <div className="px-5 py-3 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-primary-navy">Ticket Queue</h2>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {totalItems.toLocaleString('en-US')} {totalItems === 1 ? 'request' : 'requests'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-background">
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Request
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Category
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Subject
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Submitted
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Status
              </th>
            </tr>
          </thead>

          {tickets.length > 0 ? (
            <tbody className="divide-y divide-border font-body text-body-sm">
              {tickets.map((ticket) => {
                const isSelected =
                  selectedTicketId === ticket.id || selectedTicketId === ticket.ticketId;
                return (
                  <tr
                    key={ticket.id}
                    onClick={() => onSelectTicket(ticket)}
                    className={`cursor-pointer ${
                      isSelected ? 'bg-soft-teal/40' : 'hover:bg-background/60'
                    }`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTicket(ticket);
                        }}
                        aria-pressed={isSelected}
                        className="flex flex-col text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                      >
                        <span className="font-medium text-primary-navy">{ticket.ticketId}</span>
                        <span className="font-label text-label-sm text-text-secondary max-w-[140px] truncate">
                          {ticket.shortUserRef}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                      {ticket.categoryLabel}
                    </td>
                    <td
                      className="px-4 py-3 text-primary-navy font-medium max-w-[220px] truncate"
                      title={ticket.subject}
                    >
                      {ticket.subject}
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                      {ticket.submittedAtLabel}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <TicketStatusBadge status={ticket.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ) : null}
        </table>
      </div>

      {tickets.length === 0 ? (
        <div className="p-8 flex flex-col items-center text-center gap-2">
          <span className="font-headline text-title-md text-primary-navy">
            No matching support requests
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            Try clearing your search or adjusting the status and category filters.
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
      {totalPages > 1 || totalItems > 0 ? (
        <div className="px-5 py-3 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
          <span className="font-body text-body-sm text-text-secondary tabular-nums">
            Page {page} of {totalPages}
          </span>
          <nav aria-label="Support requests pagination" className="inline-flex items-center gap-1.5">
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
      ) : null}
    </div>
  );
}

/**
 * Selected Support Request Detail & Triage Panel (5 cols) matching Stitch reference.
 */
export function SupportRequestDetailCard({
  ticket,
  isDetailLoading,
  canTriageTickets,
  triageNote,
  triageNoteError,
  isUpdating,
  statusToast,
  updateError,
  onTriageNoteChange,
  onStatusUpdate,
  onAssignToSelf,
}) {
  if (!ticket) {
    return (
      <aside className="xl:col-span-5 bg-surface border border-border rounded-md p-8 text-center flex flex-col items-center gap-2">
        <span className="material-symbols-outlined text-[28px] text-text-muted" aria-hidden="true">
          support_agent
        </span>
        <span className="font-headline text-title-md text-primary-navy">No Request Selected</span>
        <p className="font-body text-body-sm text-text-secondary">
          Select a support request from the ticket queue to inspect details and record triage
          updates.
        </p>
      </aside>
    );
  }

  return (
    <aside
      className="xl:col-span-5 bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="detail-subject"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-headline text-title-sm text-primary-navy truncate">
            {ticket.ticketId}
          </span>
          <TicketStatusBadge status={ticket.status} />
          {isDetailLoading ? (
            <span className="font-label text-label-sm text-text-secondary">Syncing…</span>
          ) : null}
        </div>
        <span className="font-body text-body-sm text-text-secondary tabular-nums whitespace-nowrap">
          {ticket.submittedAtLabel}
        </span>
      </div>

      <div className="p-5 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-primary uppercase tracking-wider">
            {ticket.categoryLabel}
          </span>
          <h2 id="detail-subject" className="font-headline text-headline-sm text-primary-navy">
            {ticket.subject}
          </h2>
        </div>

        <div className="p-3 rounded bg-background border border-border flex flex-col gap-2 font-body text-body-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-text-secondary">User Reference</span>
            <span className="font-medium text-primary-navy break-all">
              {ticket.userId ? (
                <>
                  <Link
                    to={`${ADMIN_ROUTES.USERS}/${encodeURIComponent(ticket.userId)}`}
                    className="text-primary hover:underline"
                  >
                    {ticket.userId}
                  </Link>
                  {ticket.email ? ` · ${ticket.email}` : ''}
                </>
              ) : (
                ticket.userReferenceLabel
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
            <span className="text-text-secondary">Assigned Admin</span>
            <div className="flex items-center gap-2">
              <span className="font-medium text-primary-navy">
                {ticket.assignedTo || 'Unassigned'}
              </span>
              {!ticket.assignedTo && canTriageTickets ? (
                <button
                  type="button"
                  onClick={onAssignToSelf}
                  disabled={isUpdating}
                  className="font-label text-label-sm text-primary hover:underline disabled:opacity-50"
                >
                  Assign to me
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Submitted Inquiry
          </span>
          <p className="p-3.5 rounded bg-background border border-border font-body text-body-sm text-primary-navy whitespace-pre-wrap">
            {ticket.message || 'No inquiry message body was provided.'}
          </p>
        </div>

        {ticket.notes && ticket.notes.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Recorded Triage History
            </span>
            <ul className="flex flex-col gap-2">
              {ticket.notes.map((n) => (
                <li
                  key={n.id}
                  className="p-2.5 rounded bg-background border border-border font-body text-body-sm"
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span className="font-medium text-primary-navy">{n.author}</span>
                    <span className="font-label text-label-sm text-text-secondary tabular-nums">
                      {n.createdAtLabel}
                    </span>
                  </div>
                  <p className="text-text-secondary">{n.body}</p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="triage-note"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Internal Triage Note
          </label>
          <textarea
            id="triage-note"
            rows={2}
            maxLength={1000}
            disabled={!canTriageTickets || isUpdating}
            value={triageNote}
            onChange={(e) => onTriageNoteChange(e.target.value)}
            placeholder="Record verification steps or resolution notes (required when resolving)..."
            aria-invalid={Boolean(triageNoteError)}
            aria-describedby={triageNoteError ? 'triage-note-error' : undefined}
            className="w-full p-2.5 rounded border border-border bg-surface font-body text-body-sm text-primary-navy placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          />
          {triageNoteError ? (
            <p id="triage-note-error" role="alert" className="font-body text-body-sm text-error">
              {triageNoteError}
            </p>
          ) : null}
        </div>

        {updateError ? (
          <div
            role="alert"
            className="p-3 rounded bg-soft-red border border-error/30 text-on-soft-red font-body text-body-sm"
          >
            <strong>{updateError.title}:</strong> {updateError.message}
          </div>
        ) : null}

        {statusToast ? (
          <div
            className="p-2.5 rounded bg-soft-green text-on-soft-green font-body text-body-sm font-medium"
            role="status"
          >
            {statusToast}
          </div>
        ) : null}

        {/* Status Update Actions */}
        <div className="pt-3 border-t border-border flex flex-col gap-2">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Update Request Status
          </span>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onStatusUpdate('Open')}
              disabled={!canTriageTickets || isUpdating || ticket.status === 'Open'}
              className="h-9 px-2.5 rounded border border-border bg-surface text-primary-navy hover:bg-soft-amber font-label text-label-sm disabled:opacity-50"
            >
              Mark Open
            </button>
            <button
              type="button"
              onClick={() => onStatusUpdate('In Progress')}
              disabled={!canTriageTickets || isUpdating || ticket.status === 'In Progress'}
              className="h-9 px-2.5 rounded border border-border bg-surface text-primary-navy hover:bg-soft-teal font-label text-label-sm disabled:opacity-50"
            >
              In Progress
            </button>
            <button
              type="button"
              onClick={() => onStatusUpdate('Resolved')}
              disabled={!canTriageTickets || isUpdating || ticket.status === 'Resolved'}
              className="h-9 px-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-sm disabled:opacity-50"
            >
              {isUpdating ? 'Saving…' : 'Resolve'}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
