import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import DeleteSubjectModal from '../components/DeleteSubjectModal';
import {
  SubjectsEmptyState,
  SubjectsErrorState,
  SubjectsLoadingSkeleton,
} from '../components/SubjectsStates';
import SubjectsTable from '../components/SubjectsTable';
import { useSubjects } from '../hooks/useSubjects';

export default function MySubjectsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    subjects,
    filteredSubjects,
    summary,
    quota,
    statusFilter,
    searchQuery,
    isLoading,
    loadError,
    actionBusyId,
    feedback,
    setStatusFilter,
    setSearchQuery,
    clearFeedback,
    reloadSubjects,
    toggleArchiveSubject,
    deleteSubject,
  } = useSubjects();

  const [deletingSubject, setDeletingSubject] = useState(null);
  const [dismissedNavFeedback, setDismissedNavFeedback] = useState(false);

  const navFeedback =
    !dismissedNavFeedback && location.state?.subjectFeedback
      ? location.state.subjectFeedback
      : null;
  const activeFeedback = feedback || navFeedback;

  const handleDismissFeedback = () => {
    clearFeedback();
    setDismissedNavFeedback(true);
    if (location.state?.subjectFeedback) {
      navigate(location.pathname, { replace: true, state: null });
    }
  };

  const navigateToAddSubject = () => {
    navigate(WORKSPACE_ROUTES.SUBJECTS_NEW, {
      state: { from: WORKSPACE_ROUTES.SUBJECTS, existingSubjects: subjects },
    });
  };

  const navigateToEditSubject = (subject) => {
    navigate(`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(subject.id)}/edit`, {
      state: {
        from: WORKSPACE_ROUTES.SUBJECTS,
        subject,
        existingSubjects: subjects,
      },
    });
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
  };

  const semesterSubtitle = user?.semester?.trim() || 'Academic Courses';

  const statusTabs = [
    { key: 'active', label: `Active (${summary.activeCount})` },
    { key: 'archived', label: `Archived (${summary.archivedCount})` },
    { key: 'all', label: `All (${summary.totalCount})` },
  ];

  const hasSummaryData = !isLoading && !loadError;
  const summaryText = hasSummaryData
    ? `${summary.activeCount} active ${summary.activeCount === 1 ? 'course' : 'courses'} · ${summary.totalWeeklyHours.toFixed(1)} hrs/week study target · ${summary.archivedCount} archived`
    : 'Manage your courses, weekly study targets, and topic progress.';

  return (
    <WorkspaceLayout
      pageTitle="My Subjects"
      pageSubtitle={semesterSubtitle}
    >
      {/* Page Title, Academic Summary & Add Subject CTA */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-headline text-headline-lg text-primary-navy">My Subjects</h1>
            {quota && typeof quota.limit === 'number' && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-md tabular-nums">
                {summary.activeCount} / {quota.limit} plan slots
              </span>
            )}
          </div>
          <p
            id="academic-summary-line"
            className="font-body text-body-md text-text-secondary tabular-nums"
          >
            {summaryText}
          </p>
        </div>

        <button
          id="open-add-modal-btn"
          type="button"
          onClick={navigateToAddSubject}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Add Subject</span>
        </button>
      </section>

      {/* Action Feedback Banner (Success / Error / Plan Limit) */}
      {activeFeedback && (
        <div
          role={activeFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-md border px-4 py-3 flex items-start justify-between gap-3 ${
            activeFeedback.type === 'error'
              ? 'bg-soft-red/70 border-error/30 text-on-soft-red'
              : 'bg-soft-green/70 border-success/30 text-on-soft-green'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[18px] mt-0.5 shrink-0" aria-hidden="true">
              {activeFeedback.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md">{activeFeedback.title}</span>
              <span className="font-body text-body-sm">{activeFeedback.message}</span>
              {activeFeedback.code === 'QUOTA_EXCEEDED' && (
                <Link
                  to={WORKSPACE_ROUTES.BILLING}
                  className="font-label text-label-md text-primary underline w-fit mt-0.5"
                >
                  Upgrade plan
                </Link>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismissFeedback}
            aria-label="Dismiss message"
            className="p-1 rounded hover:bg-primary-navy/10 cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {/* Search & Active/Archived Filter Bar */}
      <section
        className="bg-surface border border-border rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        aria-label="Search and filter subjects"
      >
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <label htmlFor="subject-search" className="sr-only">
            Search subjects by name or code
          </label>
          <input
            id="subject-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search subjects by name or code..."
            className="w-full h-9 pl-9 pr-3 rounded border border-border bg-background font-body text-body-sm text-on-surface placeholder:text-text-secondary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Active / Archived / All Filter Pills */}
        <div
          className="flex items-center gap-1.5 flex-wrap"
          role="tablist"
          aria-label="Filter subjects by status"
        >
          {statusTabs.map((tab) => {
            const isActive = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStatusFilter(tab.key)}
                className={`status-filter-btn h-9 px-3 rounded font-label text-label-md tabular-nums cursor-pointer transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-border text-text-secondary hover:text-primary-navy hover:bg-surface-subtle'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content States */}
      {isLoading && <SubjectsLoadingSkeleton />}

      {!isLoading && loadError && (
        <SubjectsErrorState error={loadError} onRetry={reloadSubjects} />
      )}

      {!isLoading && !loadError && filteredSubjects.length > 0 && (
        <SubjectsTable
          subjects={filteredSubjects}
          actionBusyId={actionBusyId}
          onEdit={navigateToEditSubject}
          onToggleArchive={toggleArchiveSubject}
          onRequestDelete={setDeletingSubject}
        />
      )}

      {!isLoading && !loadError && filteredSubjects.length === 0 && (
        <SubjectsEmptyState
          hasAnySubjects={subjects.length > 0}
          searchQuery={searchQuery}
          statusFilter={statusFilter}
          onAddSubject={navigateToAddSubject}
          onClearFilters={handleClearFilters}
        />
      )}

      {/* Delete Confirmation Modal (SRS BR-07) */}
      {deletingSubject && (
        <DeleteSubjectModal
          key={deletingSubject.id}
          subject={deletingSubject}
          onClose={() => setDeletingSubject(null)}
          onConfirmDelete={deleteSubject}
          onArchiveInstead={toggleArchiveSubject}
        />
      )}
    </WorkspaceLayout>
  );
}
