import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import DeleteExamModal from '../components/DeleteExamModal';
import ExamsCalendarView from '../components/ExamsCalendarView';
import ExamsOverviewStrip from '../components/ExamsOverviewStrip';
import {
  ExamsEmptyState,
  ExamsErrorState,
  ExamsLoadingSkeleton,
} from '../components/ExamsStates';
import ExamsTable from '../components/ExamsTable';
import { useExams } from '../hooks/useExams';
import { EXAM_RANGE_FILTER_OPTIONS } from '../validations/examValidation';

export default function ExamsDeadlinesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    exams,
    filteredExams,
    subjects,
    subjectFilterOptions,
    overview,
    subjectFilter,
    rangeFilter,
    searchQuery,
    viewMode,
    hasActiveFilters,
    isLoading,
    loadError,
    actionBusyId,
    feedback,
    setSubjectFilter,
    setRangeFilter,
    setSearchQuery,
    setViewMode,
    resetFilters,
    clearFeedback,
    reloadExams,
    deleteExam,
  } = useExams();

  const [deletingExam, setDeletingExam] = useState(null);
  const [dismissedNavFeedback, setDismissedNavFeedback] = useState(false);

  const navFeedback =
    !dismissedNavFeedback && location.state?.examFeedback
      ? location.state.examFeedback
      : null;
  const activeFeedback = feedback || navFeedback;

  const handleDismissFeedback = () => {
    clearFeedback();
    setDismissedNavFeedback(true);
    if (location.state?.examFeedback) {
      navigate(location.pathname, { replace: true, state: null });
    }
  };

  const navigateToAddExam = () => {
    navigate(WORKSPACE_ROUTES.EXAMS_NEW, {
      state: { from: WORKSPACE_ROUTES.EXAMS, subjects, existingExams: exams },
    });
  };

  const navigateToEditExam = (exam) => {
    navigate(`${WORKSPACE_ROUTES.EXAMS}/${encodeURIComponent(exam.id)}/edit`, {
      state: { from: WORKSPACE_ROUTES.EXAMS, exam, subjects, existingExams: exams },
    });
  };

  const semesterSubtitle = user?.semester?.trim() || 'Examinations & Assessment Calendar';

  return (
    <WorkspaceLayout pageTitle="Exams & Deadlines" pageSubtitle={semesterSubtitle}>
      {/* Page Heading & Add Exam CTA */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">
            Exams &amp; Deadlines
          </h1>
          <p className="font-body text-body-md text-text-secondary">
            Track upcoming midterms, quizzes, and final examinations with countdown indicators and
            topic preparation.
          </p>
        </div>

        <button
          id="open-add-exam-btn"
          type="button"
          onClick={navigateToAddExam}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Add Exam</span>
        </button>
      </section>

      {/* Action Feedback Banner */}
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

      {isLoading && <ExamsLoadingSkeleton />}

      {!isLoading && loadError && <ExamsErrorState error={loadError} onRetry={reloadExams} />}

      {!isLoading && !loadError && exams.length === 0 && (
        <ExamsEmptyState
          hasAnyExams={false}
          hasActiveFilters={false}
          onAddExam={navigateToAddExam}
          onResetFilters={resetFilters}
        />
      )}

      {!isLoading && !loadError && exams.length > 0 && (
        <div id="populated-exams-view" className="flex flex-col gap-6">
          {/* Upcoming Exams Overview Strip */}
          <ExamsOverviewStrip overview={overview} />

          {/* Search, Filter & View Toggle Bar */}
          <section
            className="bg-surface border border-border rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            aria-label="Filter and view options"
          >
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <span
                  className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <label htmlFor="exam-search-input" className="sr-only">
                  Search examinations
                </label>
                <input
                  id="exam-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search exams or location..."
                  className="w-full h-9 pl-9 pr-3 rounded border border-border bg-background font-body text-body-sm text-on-surface placeholder:text-text-secondary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label htmlFor="exam-subject-filter" className="sr-only">
                  Filter by subject
                </label>
                <select
                  id="exam-subject-filter"
                  value={subjectFilter}
                  onChange={(event) => setSubjectFilter(event.target.value)}
                  className="h-9 px-3 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  <option value="all">All subjects</option>
                  {subjectFilterOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="exam-range-filter" className="sr-only">
                  Filter by date range
                </label>
                <select
                  id="exam-range-filter"
                  value={rangeFilter}
                  onChange={(event) => setRangeFilter(event.target.value)}
                  className="h-9 px-3 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  {EXAM_RANGE_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* List / Calendar View Toggle */}
            <div
              className="inline-flex p-0.5 rounded bg-background border border-border self-start lg:self-auto"
              role="tablist"
              aria-label="Exam view mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={`view-toggle-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-md cursor-pointer transition-colors duration-state-change ${
                  viewMode === 'list'
                    ? 'bg-primary text-on-primary'
                    : 'text-text-secondary hover:text-primary-navy'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  view_list
                </span>
                <span>List</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'calendar'}
                onClick={() => setViewMode('calendar')}
                className={`view-toggle-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-md cursor-pointer transition-colors duration-state-change ${
                  viewMode === 'calendar'
                    ? 'bg-primary text-on-primary'
                    : 'text-text-secondary hover:text-primary-navy'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  calendar_month
                </span>
                <span>Calendar</span>
              </button>
            </div>
          </section>

          {viewMode === 'calendar' ? (
            <ExamsCalendarView
              exams={filteredExams}
              nextExam={overview.nextExam}
              onSelectExam={navigateToEditExam}
            />
          ) : filteredExams.length > 0 ? (
            <ExamsTable
              exams={filteredExams}
              actionBusyId={actionBusyId}
              onEdit={navigateToEditExam}
              onRequestDelete={setDeletingExam}
            />
          ) : (
            <ExamsEmptyState
              hasAnyExams
              hasActiveFilters={hasActiveFilters}
              onAddExam={navigateToAddExam}
              onResetFilters={resetFilters}
            />
          )}
        </div>
      )}

      {/* Delete Exam Confirmation Modal */}
      {deletingExam && (
        <DeleteExamModal
          key={deletingExam.id}
          exam={deletingExam}
          onClose={() => setDeletingExam(null)}
          onConfirmDelete={deleteExam}
        />
      )}
    </WorkspaceLayout>
  );
}
