import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import DeleteTaskModal from '../components/DeleteTaskModal';
import TaskFiltersToolbar from '../components/TaskFiltersToolbar';
import {
  TasksEmptyState,
  TasksErrorState,
  TasksLoadingSkeleton,
} from '../components/TasksStates';
import TasksTable from '../components/TasksTable';
import { useTasks } from '../hooks/useTasks';

export default function TasksManagementPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    tasks,
    subjects,
    subjectFilterOptions,
    paginatedTasks,
    pagination,
    summary,
    statusTab,
    searchQuery,
    subjectFilter,
    priorityFilter,
    dueFilter,
    sortBy,
    hasActiveFilters,
    isLoading,
    loadError,
    actionBusyId,
    feedback,
    setStatusTab,
    setSearchQuery,
    setSubjectFilter,
    setPriorityFilter,
    setDueFilter,
    setSortBy,
    setPage,
    resetFilters,
    clearFeedback,
    reloadTasks,
    toggleTaskCompletion,
    deleteTask,
  } = useTasks();

  const [deletingTask, setDeletingTask] = useState(null);
  const [dismissedNavFeedback, setDismissedNavFeedback] = useState(false);

  const navFeedback =
    !dismissedNavFeedback && location.state?.taskFeedback
      ? location.state.taskFeedback
      : null;
  const activeFeedback = feedback || navFeedback;

  const handleDismissFeedback = () => {
    clearFeedback();
    setDismissedNavFeedback(true);
    if (location.state?.taskFeedback) {
      navigate(location.pathname, { replace: true, state: null });
    }
  };

  const navigateToAddTask = () => {
    navigate(WORKSPACE_ROUTES.TASKS_NEW, {
      state: { from: WORKSPACE_ROUTES.TASKS, subjects, existingTasks: tasks },
    });
  };

  const navigateToEditTask = (task) => {
    navigate(`${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}/edit`, {
      state: { from: WORKSPACE_ROUTES.TASKS, task, subjects, existingTasks: tasks },
    });
  };

  const semesterSubtitle = user?.semester?.trim() || 'Assignments & Coursework';
  const hasSummaryData = !isLoading && !loadError;
  const summaryText = hasSummaryData
    ? `${summary.activeCount} active ${summary.activeCount === 1 ? 'task' : 'tasks'} · ${summary.overdueCount} overdue · ${summary.completedCount} completed`
    : 'Organize assignments, prioritize deadlines, and sync work with your study planner.';

  return (
    <WorkspaceLayout
      pageTitle="Tasks"
      pageSubtitle={semesterSubtitle}
      activeTasksCount={hasSummaryData ? summary.activeCount : null}
    >
      {/* Page Heading & Add Task CTA */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">
            Tasks &amp; Assignments
          </h1>
          <p
            id="tasks-summary-line"
            className="font-body text-body-md text-text-secondary tabular-nums"
          >
            {summaryText}
          </p>
        </div>

        <button
          id="open-add-task-btn"
          type="button"
          onClick={navigateToAddTask}
          className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Add Task</span>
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

      {/* Reusable Status Tabs + Search, Filter & Sort Toolbar */}
      <TaskFiltersToolbar
        summary={summary}
        statusTab={statusTab}
        searchQuery={searchQuery}
        subjectFilter={subjectFilter}
        priorityFilter={priorityFilter}
        dueFilter={dueFilter}
        sortBy={sortBy}
        subjectOptions={subjectFilterOptions}
        onStatusTabChange={setStatusTab}
        onSearchChange={setSearchQuery}
        onSubjectFilterChange={setSubjectFilter}
        onPriorityFilterChange={setPriorityFilter}
        onDueFilterChange={setDueFilter}
        onSortChange={setSortBy}
      />

      {/* Main Content States */}
      {isLoading && <TasksLoadingSkeleton />}

      {!isLoading && loadError && <TasksErrorState error={loadError} onRetry={reloadTasks} />}

      {!isLoading && !loadError && paginatedTasks.length > 0 && (
        <TasksTable
          tasks={paginatedTasks}
          pagination={pagination}
          actionBusyId={actionBusyId}
          onToggleComplete={toggleTaskCompletion}
          onEdit={navigateToEditTask}
          onRequestDelete={setDeletingTask}
          onPageChange={setPage}
        />
      )}

      {!isLoading && !loadError && paginatedTasks.length === 0 && (
        <TasksEmptyState
          hasActiveFilters={hasActiveFilters}
          onAddTask={navigateToAddTask}
          onResetFilters={resetFilters}
        />
      )}

      {/* Delete Task Confirmation Modal */}
      {deletingTask && (
        <DeleteTaskModal
          key={deletingTask.id}
          task={deletingTask}
          onClose={() => setDeletingTask(null)}
          onConfirmDelete={deleteTask}
        />
      )}
    </WorkspaceLayout>
  );
}
