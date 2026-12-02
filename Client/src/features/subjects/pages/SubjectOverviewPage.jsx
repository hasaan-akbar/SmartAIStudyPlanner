import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  SubjectExamsPanel,
  SubjectSessionsPanel,
  SubjectStudyHistoryCard,
  SubjectTasksPanel,
  SubjectTopicsPanel,
} from '../components/SubjectOverviewPanels';
import {
  SubjectOverviewErrorState,
  SubjectOverviewSkeleton,
} from '../components/SubjectOverviewStates';
import { useSubjectOverview } from '../hooks/useSubjectOverview';
import { getDifficultyBadgeClass } from '../validations/subjectValidation';

export default function SubjectOverviewPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [dismissedNavFeedback, setDismissedNavFeedback] = useState(false);

  const {
    overview,
    tasks,
    isLoading,
    error,
    taskBusyId,
    taskActionError,
    clearTaskActionError,
    reload,
    toggleTaskCompletion,
  } = useSubjectOverview(id);

  const subject = overview?.subject ?? null;
  const navFeedback =
    !dismissedNavFeedback && location.state?.subjectFeedback
      ? location.state.subjectFeedback
      : null;

  const handleDismissFeedback = () => {
    setDismissedNavFeedback(true);
    if (location.state?.subjectFeedback) {
      navigate(location.pathname, { replace: true, state: null });
    }
  };

  const breadcrumbLabel = subject
    ? subject.code
      ? `${subject.code} · ${subject.name}`
      : subject.name
    : 'Subject Overview';

  const breadcrumbNode = (
    <>
      <Link
        to={WORKSPACE_ROUTES.SUBJECTS}
        className="font-label text-label-md text-text-secondary hover:text-primary-navy whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
      >
        My Subjects
      </Link>
      <span className="text-border" aria-hidden="true">
        /
      </span>
      <span className="font-headline text-title-sm text-primary-navy truncate">
        {breadcrumbLabel}
      </span>
    </>
  );

  const tabs = subject
    ? [
        { key: 'overview', label: 'Overview' },
        { key: 'tasks', label: `Tasks (${tasks.length})` },
        { key: 'exams', label: `Exams (${overview.exams.length})` },
        { key: 'sessions', label: `Study Sessions (${overview.totalSessionsCount})` },
        { key: 'topics', label: `Topics (${overview.topics.length || subject.topicsTotal || 0})` },
      ]
    : [];

  return (
    <WorkspaceLayout pageTitle={breadcrumbLabel} breadcrumb={breadcrumbNode}>
      {navFeedback && (
        <div
          role={navFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-md border px-4 py-3 flex items-start justify-between gap-3 ${
            navFeedback.type === 'error'
              ? 'bg-soft-red/70 border-error/30 text-on-soft-red'
              : 'bg-soft-green/70 border-success/30 text-on-soft-green'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[18px] mt-0.5 shrink-0" aria-hidden="true">
              {navFeedback.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md">{navFeedback.title}</span>
              <span className="font-body text-body-sm">{navFeedback.message}</span>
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

      {isLoading && <SubjectOverviewSkeleton />}

      {!isLoading && error && <SubjectOverviewErrorState error={error} onRetry={reload} />}

      {!isLoading && !error && subject && (
        <>
          {/* Subject Identity Hero Card */}
          <section
            className="bg-surface border border-border rounded-md overflow-hidden"
            aria-labelledby="subject-title"
          >
            {/* Subject Color Accent Strip */}
            <div
              className="h-1.5 w-full"
              style={{ backgroundColor: subject.colorHex }}
              aria-hidden="true"
            />

            <div className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              <div className="flex flex-col gap-2.5 max-w-2xl">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="w-3 h-3 rounded-full inline-block shrink-0"
                    style={{ backgroundColor: subject.colorHex }}
                    aria-hidden="true"
                  />
                  {subject.code && (
                    <span className="px-2.5 py-0.5 rounded bg-surface-subtle text-primary-navy font-label text-label-md">
                      {subject.code}
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${getDifficultyBadgeClass(
                      subject.difficulty
                    )}`}
                  >
                    {subject.difficulty}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${
                      subject.archived
                        ? 'bg-surface-subtle text-text-secondary'
                        : 'bg-soft-green text-on-soft-green'
                    }`}
                  >
                    {subject.archived ? 'Archived' : 'Active'}
                  </span>
                </div>

                <h1 id="subject-title" className="font-headline text-headline-lg text-primary-navy">
                  {subject.name}
                </h1>

                {subject.description && (
                  <p className="font-body text-body-md text-text-secondary text-pretty">
                    {subject.description}
                  </p>
                )}
              </div>

              {/* Actions & Weekly Target Hours Summary */}
              <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <Link
                    to={`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(subject.id)}/edit`}
                    state={{
                      subject,
                      from: `${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(subject.id)}`,
                    }}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      edit
                    </span>
                    <span>Edit Subject</span>
                  </Link>

                  <Link
                    to={`${WORKSPACE_ROUTES.FOCUS}?subjectId=${encodeURIComponent(subject.id)}`}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      play_arrow
                    </span>
                    <span>Start Session</span>
                  </Link>
                </div>

                <div className="flex items-center gap-2 text-right">
                  <span className="font-body text-body-sm text-text-secondary">Weekly target:</span>
                  <span className="font-headline text-title-sm text-primary-navy tabular-nums">
                    {overview.weeklyProgress.loggedHours.toFixed(1)} /{' '}
                    {overview.weeklyProgress.targetHours.toFixed(1)} hrs (
                    {overview.weeklyProgress.percent}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Contextual Sub-Navigation Tabs */}
            <nav
              aria-label="Subject sections"
              role="tablist"
              className="px-6 border-t border-border bg-background/50 flex items-center gap-1 overflow-x-auto"
            >
              {tabs.map((tab) => {
                const isSelected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTab(tab.key)}
                    className={`subj-tab px-3.5 py-3 border-b-2 font-label text-label-md whitespace-nowrap cursor-pointer transition-colors duration-state-change ${
                      isSelected
                        ? 'border-primary text-primary-navy'
                        : 'border-transparent text-text-secondary hover:text-primary-navy'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </section>

          {/* Main 12-Column Subject Workspace Grid */}
          {activeTab === 'overview' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column (7 cols): Tasks & Topics */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                <SubjectTasksPanel
                  subjectId={subject.id}
                  tasks={tasks}
                  taskBusyId={taskBusyId}
                  taskActionError={taskActionError}
                  onClearError={clearTaskActionError}
                  onToggleTask={toggleTaskCompletion}
                />
                <SubjectTopicsPanel subject={subject} topics={overview.topics} />
              </div>

              {/* Right Column (5 cols): Exams, Study History & Recent Sessions */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <SubjectExamsPanel subjectId={subject.id} exams={overview.exams} />
                <SubjectStudyHistoryCard
                  studyHistory={overview.studyHistory}
                  targetHours={subject.targetHours}
                />
                <SubjectSessionsPanel
                  subjectId={subject.id}
                  sessions={overview.sessions}
                  totalSessionsCount={overview.totalSessionsCount}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {activeTab === 'tasks' && (
                <SubjectTasksPanel
                  subjectId={subject.id}
                  tasks={tasks}
                  taskBusyId={taskBusyId}
                  taskActionError={taskActionError}
                  onClearError={clearTaskActionError}
                  onToggleTask={toggleTaskCompletion}
                />
              )}

              {activeTab === 'topics' && (
                <SubjectTopicsPanel subject={subject} topics={overview.topics} />
              )}

              {activeTab === 'exams' && (
                <SubjectExamsPanel subjectId={subject.id} exams={overview.exams} />
              )}

              {activeTab === 'sessions' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7">
                    <SubjectSessionsPanel
                      subjectId={subject.id}
                      sessions={overview.sessions}
                      totalSessionsCount={overview.totalSessionsCount}
                    />
                  </div>
                  <div className="lg:col-span-5">
                    <SubjectStudyHistoryCard
                      studyHistory={overview.studyHistory}
                      targetHours={subject.targetHours}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </WorkspaceLayout>
  );
}
