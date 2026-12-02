import {
  TASK_DUE_FILTERS,
  TASK_PRIORITY_OPTIONS,
  TASK_SORT_OPTIONS,
  TASK_STATUS_TABS,
} from '../validations/taskValidation';

/**
 * Reusable Status Tabs + Search, Subject, Priority, Due Date & Sort Toolbar
 * Reproducing Stitch tasks_management/code.html lines 234–293.
 */
export default function TaskFiltersToolbar({
  summary,
  statusTab,
  searchQuery,
  subjectFilter,
  priorityFilter,
  dueFilter,
  sortBy,
  subjectOptions,
  onStatusTabChange,
  onSearchChange,
  onSubjectFilterChange,
  onPriorityFilterChange,
  onDueFilterChange,
  onSortChange,
}) {
  const getTabCount = (key) => {
    if (key === 'all') return summary.totalCount;
    if (key === 'pending') return summary.pendingCount;
    if (key === 'in_progress') return summary.inProgressCount;
    if (key === 'completed') return summary.completedCount;
    return 0;
  };

  return (
    <section
      className="bg-surface border border-border rounded-md p-4 flex flex-col gap-4"
      aria-label="Task filters and search"
    >
      {/* Status Tabs */}
      <div className="flex items-center justify-between gap-4 border-b border-border pb-3 overflow-x-auto">
        <div
          className="flex items-center gap-1.5"
          role="tablist"
          aria-label="Filter tasks by status"
        >
          {TASK_STATUS_TABS.map((tab) => {
            const isActive = statusTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onStatusTabChange(tab.key)}
                className={`status-tab h-9 px-3 rounded font-label text-label-md whitespace-nowrap tabular-nums cursor-pointer transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-border text-text-secondary hover:text-primary-navy hover:bg-surface-subtle'
                }`}
              >
                {tab.label} ({getTabCount(tab.key)})
              </button>
            );
          })}
        </div>
      </div>

      {/* Search, Subject, Priority, Due Date & Sort Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-4 relative">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <label htmlFor="task-search" className="sr-only">
            Search tasks
          </label>
          <input
            id="task-search"
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search tasks..."
            className="w-full h-9 pl-9 pr-3 rounded border border-border bg-background font-body text-body-sm text-on-surface placeholder:text-text-secondary focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-subject" className="sr-only">
            Filter by subject
          </label>
          <select
            id="filter-subject"
            value={subjectFilter}
            onChange={(event) => onSubjectFilterChange(event.target.value)}
            className="w-full h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All subjects</option>
            {subjectOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-priority" className="sr-only">
            Filter by priority
          </label>
          <select
            id="filter-priority"
            value={priorityFilter}
            onChange={(event) => onPriorityFilterChange(event.target.value)}
            className="w-full h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All priorities</option>
            {TASK_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} priority
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-due" className="sr-only">
            Filter by due date
          </label>
          <select
            id="filter-due"
            value={dueFilter}
            onChange={(event) => onDueFilterChange(event.target.value)}
            className="w-full h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            {TASK_DUE_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="sort-tasks" className="sr-only">
            Sort tasks
          </label>
          <select
            id="sort-tasks"
            value={sortBy}
            onChange={(event) => onSortChange(event.target.value)}
            className="w-full h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            {TASK_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  );
}
