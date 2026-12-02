import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import { extractFirstName } from '../../onboarding/services/onboardingService';
import AiRecommendationStrip from '../components/AiRecommendationStrip';
import DashboardEmptyState from '../components/DashboardEmptyState';
import DashboardMetricsStrip from '../components/DashboardMetricsStrip';
import SubjectProgressCard from '../components/SubjectProgressCard';
import TasksDeadlinesCard from '../components/TasksDeadlinesCard';
import TodayStudyPlanCard from '../components/TodayStudyPlanCard';
import UpcomingExamsCard from '../components/UpcomingExamsCard';
import WeeklyStudyHoursCard from '../components/WeeklyStudyHoursCard';
import { useDashboardData } from '../hooks/useDashboardData';
import {
  formatDashboardDate,
  getTimeBasedGreeting,
  isDashboardEmpty,
} from '../services/dashboardService';

function DashboardLoadingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard overview" className="flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-md p-5 h-32 animate-pulse flex flex-col justify-between"
          >
            <div className="h-4 w-28 rounded bg-surface-subtle" />
            <div className="flex flex-col gap-2">
              <div className="h-6 w-32 rounded bg-surface-subtle" />
              <div className="h-2 w-full rounded bg-surface-subtle" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-border rounded-md p-5 h-72 animate-pulse" />
        <div className="lg:col-span-5 bg-surface border border-border rounded-md p-5 h-72 animate-pulse" />
      </div>
    </div>
  );
}

function buildGreetingSubtext(summary) {
  if (!summary) {
    return 'Connect your courses, tasks, and weekly availability to build a personalized study plan.';
  }

  const parts = [];
  if (summary.todaySessions.length > 0) {
    parts.push(
      `${summary.todaySessions.length} study ${
        summary.todaySessions.length === 1 ? 'block' : 'blocks'
      } scheduled today`
    );
  }
  if (summary.tasksSummary.overdueCount > 0) {
    parts.push(
      `${summary.tasksSummary.overdueCount} overdue ${
        summary.tasksSummary.overdueCount === 1 ? 'task' : 'tasks'
      } to clear`
    );
  }
  if (summary.nextExam && typeof summary.nextExam.daysUntil === 'number') {
    const examName = summary.nextExam.title || summary.nextExam.subjectCode || 'upcoming exam';
    parts.push(
      `${examName} in ${
        summary.nextExam.daysUntil === 0
          ? 'today'
          : summary.nextExam.daysUntil === 1
            ? '1 day'
            : `${summary.nextExam.daysUntil} days`
      }`
    );
  }

  if (parts.length === 0) {
    return 'Your study overview is up to date. Use the quick actions to add tasks, exams, or generate a study plan.';
  }

  return `You have ${parts.join(', ')}.`;
}

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const {
    summary,
    isLoading,
    isRefreshing,
    error,
    recActionState,
    refresh,
    applyRecommendation,
    dismissRecommendation,
  } = useDashboardData();

  const todayFormatted = formatDashboardDate(new Date());
  const greetingPrefix = getTimeBasedGreeting(new Date());
  const firstName = extractFirstName(summary?.studentName || user?.name);
  const greetingHeading = firstName ? `${greetingPrefix}, ${firstName}` : greetingPrefix;

  const programLabel = summary?.programLabel || user?.program || '';
  const termLabel = summary?.termLabel || '';
  const headerSubtitle = [termLabel].filter(Boolean).join(' · ');
  const contextMeta = [programLabel, termLabel].filter(Boolean).join(' · ');

  const isEmpty = !isLoading && !error && isDashboardEmpty(summary);

  const totalTodayHours = summary?.dailyGoal?.targetHours ?? null;

  return (
    <WorkspaceLayout
      pageTitle="Dashboard"
      pageSubtitle={headerSubtitle}
      activeTasksCount={summary?.tasksSummary?.activeCount ?? null}
      unreadNotificationCount={summary?.unreadNotificationCount ?? 0}
      programLabel={programLabel}
      headerActions={
        <button
          type="button"
          onClick={refresh}
          disabled={isLoading || isRefreshing}
          aria-label="Refresh dashboard data"
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded border border-border bg-surface font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <span
            className={`material-symbols-outlined text-[16px] ${
              isRefreshing ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          >
            refresh
          </span>
          <span className="hidden sm:inline">{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      }
    >
      {/* Personalized Greeting, Today's Date & Quick Actions */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
              {todayFormatted}
            </span>
            {contextMeta && (
              <span className="font-body text-body-sm text-text-secondary">{contextMeta}</span>
            )}
          </div>
          <h1 className="font-headline text-headline-lg text-primary-navy text-balance">
            {greetingHeading}
          </h1>
          <p id="greeting-subtext" className="font-body text-body-md text-text-secondary text-pretty">
            {error
              ? 'Live study metrics could not be loaded from the backend right now.'
              : buildGreetingSubtext(summary)}
          </p>
        </div>

        {/* Quick Actions Bar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0" aria-label="Quick actions">
          <Link
            to={WORKSPACE_ROUTES.TASKS_NEW}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              add_task
            </span>
            <span>Add Task</span>
          </Link>
          <Link
            to={WORKSPACE_ROUTES.SUBJECTS_NEW}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              library_add
            </span>
            <span>Add Subject</span>
          </Link>
          <Link
            to={WORKSPACE_ROUTES.EXAMS_NEW}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              event
            </span>
            <span>Add Exam</span>
          </Link>
          <Link
            to={WORKSPACE_ROUTES.PLANNER}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              auto_awesome
            </span>
            <span>Generate Study Plan</span>
          </Link>
        </div>
      </section>

      {/* LOADING STATE */}
      {isLoading && <DashboardLoadingSkeleton />}

      {/* ERROR STATE (Honest backend failure / unauthorized notice — never falls back to fake student metrics) */}
      {!isLoading && error && (
        <section
          role="alert"
          aria-live="assertive"
          className="bg-surface border border-error/30 rounded-md p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-full bg-soft-red text-on-soft-red flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px] text-error" aria-hidden="true">
                error
              </span>
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-title-md text-primary-navy">{error.title}</h2>
              <p className="font-body text-body-md text-text-secondary text-pretty">
                {error.message}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {error.code === 'UNAUTHORIZED' ? (
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="inline-flex items-center justify-center h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change"
              >
                Sign In
              </Link>
            ) : (
              <button
                type="button"
                onClick={refresh}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  refresh
                </span>
                <span>Retry</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* NEW USER EMPTY STATE */}
      {!isLoading && !error && isEmpty && <DashboardEmptyState />}

      {/* POPULATED / PARTIAL-DATA WORKSPACE VIEW */}
      {!isLoading && !error && !isEmpty && summary && (
        <div id="populated-dashboard" className="flex flex-col gap-6">
          {/* AI Planning Recommendation Strip (only rendered when backend supplies a recommendation) */}
          <AiRecommendationStrip
            recommendation={summary.recommendation}
            actionState={recActionState}
            onApply={applyRecommendation}
            onDismiss={dismissRecommendation}
          />

          {/* Academic Overview Metrics Strip (4 Cards) */}
          <DashboardMetricsStrip
            dailyGoal={summary.dailyGoal}
            tasksSummary={summary.tasksSummary}
            nextExam={summary.nextExam}
            weeklyTarget={summary.weeklyTarget}
          />

          {/* Primary 12-Column Asymmetric Workspace Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Primary Column (7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              <TodayStudyPlanCard
                dateLabel={todayFormatted}
                sessions={summary.todaySessions}
                totalScheduledHours={totalTodayHours}
              />
              <TasksDeadlinesCard tasks={summary.tasks} />
            </div>

            {/* Right Secondary Column (5 cols) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <WeeklyStudyHoursCard weeklyStudyHours={summary.weeklyStudyHours} />
              <UpcomingExamsCard exams={summary.upcomingExams} />
              <SubjectProgressCard subjects={summary.subjectProgress} />
            </div>
          </div>
        </div>
      )}
    </WorkspaceLayout>
  );
}
