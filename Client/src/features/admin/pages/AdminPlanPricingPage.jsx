import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AdminPlanEditorPanel,
  AdminPlanPricingLoadingSkeleton,
  ConfiguredPlansTableCard,
  PlanConfigHistoryCard,
  PublishPlanConfirmDialog,
} from '../components/AdminPlanPricingViews';
import { useAdminPlanPricing } from '../hooks/useAdminPlanPricing';

/**
 * Screen 58 — Admin Plan & Pricing Configuration (`/admin/plans`).
 * Protected administrative console for viewing, creating, and updating server-defined
 * subscription plans with strict validation, publish confirmation, historical invoice
 * preservation, and configuration audit history.
 */
export default function AdminPlanPricingPage() {
  const {
    canModifyPlans,
    plans,
    history,
    isLoading,
    isRefreshing,
    loadError,
    editorOpen,
    editingPlan,
    formValues,
    formErrors,
    publishPreview,
    isSaving,
    saveToast,
    saveError,
    openCreateEditor,
    openEditEditor,
    closeEditor,
    handleFieldChange,
    requestPublishConfirmation,
    cancelPublishConfirmation,
    confirmAndPublishPlan,
    dismissToast,
    reloadConfiguration,
    refreshConfiguration,
  } = useAdminPlanPricing();

  const headerActions = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={refreshConfiguration}
        disabled={isLoading || isRefreshing}
        className="h-10 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap"
      >
        <span
          className={`material-symbols-outlined text-[18px] ${isRefreshing ? 'animate-spin' : ''}`}
          aria-hidden="true"
        >
          refresh
        </span>
        <span className="hidden sm:inline">{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
      </button>

      {canModifyPlans ? (
        <button
          type="button"
          onClick={openCreateEditor}
          disabled={isSaving}
          className="h-10 px-4 inline-flex items-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Create Plan</span>
        </button>
      ) : null}
    </div>
  );

  return (
    <AdminLayout
      pageTitle="Plan & Pricing Configuration"
      pageSubtitle="Manage configured subscription plans, intervals, and catalog status"
      headerActions={headerActions}
      mainClassName="max-w-6xl px-4 sm:px-6 lg:px-8 py-6 gap-6"
    >
      {/* Business Rule Scope Notice */}
      <section
        className="bg-soft-amber border border-border rounded-md p-4 flex items-start gap-3"
        aria-label="Configuration impact notice"
      >
        <span
          className="material-symbols-outlined text-[20px] text-on-soft-amber shrink-0 mt-0.5"
          aria-hidden="true"
        >
          info
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-title text-title-sm text-on-soft-amber">
            Scope of Plan &amp; Pricing Changes
          </span>
          <p className="font-body text-body-sm text-on-soft-amber">
            Configuration updates affect future subscription operations (new checkouts and
            subsequent renewals) according to the implemented business rules. Settled invoices and
            current active billing periods are not retroactively modified.
          </p>
        </div>
      </section>

      {/* Server-Confirmed Action Feedback Banner */}
      {saveToast ? (
        <div
          className="p-3.5 rounded bg-soft-green text-on-soft-green border border-success/30 flex items-center justify-between gap-3"
          role="status"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span className="font-body text-body-sm font-medium">{saveToast}</span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="font-label text-label-sm underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Create / Edit Plan Form Panel */}
      {editorOpen && canModifyPlans ? (
        <AdminPlanEditorPanel
          editingPlan={editingPlan}
          formValues={formValues}
          formErrors={formErrors}
          saveError={saveError}
          isSaving={isSaving}
          onFieldChange={handleFieldChange}
          onClose={closeEditor}
          onSubmit={requestPublishConfirmation}
        />
      ) : null}

      {/* Loading, Error, or Data Tables */}
      {isLoading ? (
        <AdminPlanPricingLoadingSkeleton />
      ) : loadError ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadConfiguration} />
      ) : (
        <>
          <ConfiguredPlansTableCard
            plans={plans}
            canModifyPlans={canModifyPlans}
            onEditPlan={openEditEditor}
          />
          <PlanConfigHistoryCard history={history} />
        </>
      )}

      {/* Explicit Publish Confirmation Dialog */}
      <PublishPlanConfirmDialog
        publishPreview={publishPreview}
        isSaving={isSaving}
        onCancel={cancelPublishConfirmation}
        onConfirm={confirmAndPublishPlan}
      />
    </AdminLayout>
  );
}
