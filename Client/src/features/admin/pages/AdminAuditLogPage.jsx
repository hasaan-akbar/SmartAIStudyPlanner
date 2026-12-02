import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AdminAuditLogLoadingSkeleton,
  AuditLogFilterBar,
  AuditLogTableCard,
  AuditMetadataInspectorPanel,
} from '../components/AdminAuditLogViews';
import { useAdminAuditLog } from '../hooks/useAdminAuditLog';

/**
 * Screen 62 — Admin Audit Log (`/admin/audit-log`).
 * Strictly read-only chronological ledger for viewing backend-enforced administrative
 * and governance audit records with filtering, pagination, and authorized metadata inspection.
 */
export default function AdminAuditLogPage() {
  const {
    records,
    pagination,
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
    reloadAuditLogs,
    refreshAuditLogs,
  } = useAdminAuditLog();

  const headerActions = (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-subtle text-primary-navy font-label text-label-sm whitespace-nowrap shrink-0">
        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
          lock
        </span>
        <span>Read-Only Ledger</span>
      </span>
      <button
        type="button"
        onClick={refreshAuditLogs}
        disabled={isLoading || isRefreshing}
        className="h-9 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap"
      >
        <span
          className={`material-symbols-outlined text-[18px] ${isRefreshing ? 'animate-spin' : ''}`}
          aria-hidden="true"
        >
          refresh
        </span>
        <span className="hidden sm:inline">{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      pageTitle="Administrative Audit Log"
      pageSubtitle="Chronological traceability ledger of administrative and governance actions"
      headerActions={headerActions}
      mainClassName="max-w-7xl px-4 sm:px-6 lg:px-8 py-6 gap-5"
    >
      {/* Traceability & Immutability Notice */}
      <section
        className="bg-surface border border-border rounded-md p-4 flex items-start gap-3"
        aria-label="Audit immutability notice"
      >
        <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-soft-teal text-primary shrink-0">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            verified_user
          </span>
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-title text-title-sm text-primary-navy">
            Immutable Governance Traceability
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            Audit records are append-only traceability entries retained for security and compliance
            verification. Editing or deleting audit history is disabled.
          </p>
        </div>
      </section>

      {isLoading ? (
        <AdminAuditLogLoadingSkeleton />
      ) : loadError ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadAuditLogs} />
      ) : (
        <>
          <AuditMetadataInspectorPanel
            record={inspectedRecord}
            isInspectLoading={isInspectLoading}
            inspectError={inspectError}
            onClose={handleCloseInspector}
          />

          <AuditLogFilterBar
            searchInput={searchInput}
            targetTypeFilter={targetTypeFilter}
            actorFilter={actorFilter}
            availableTargetTypes={availableTargetTypes}
            availableActors={availableActors}
            onSearchChange={handleSearchChange}
            onTargetTypeChange={handleTargetTypeChange}
            onActorChange={handleActorChange}
            onReset={handleResetFilters}
          />

          <AuditLogTableCard
            records={records}
            pagination={pagination}
            inspectedRecordId={inspectedRecord?.id ?? null}
            onInspectRecord={handleInspectRecord}
            onPageChange={setCurrentPage}
            onResetFilters={handleResetFilters}
          />
        </>
      )}
    </AdminLayout>
  );
}
