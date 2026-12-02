import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { filterDashboardTasks } from '../services/dashboardService';

const TASK_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
];

export default function TasksDeadlinesCard({ tasks = [] }) {
  const [activeFilter, setActiveFilter] = useState('all');

  const filteredTasks = useMemo(
    () => filterDashboardTasks(tasks, activeFilter),
    [tasks, activeFilter]
  );

  return (
    <section className="flex flex-col gap-3" aria-labelledby="tasks-table-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="tasks-table-heading" className="font-headline text-title-md text-primary-navy">
          Tasks &amp; upcoming deadlines
        </h2>
        <div className="flex items-center gap-1.5" role="group" aria-label="Filter dashboard tasks">
          {TASK_FILTERS.map((filter) => {
            const isSelected = activeFilter === filter.key;
            return (
              <button
                key={filter.key}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveFilter(filter.key)}
                className={`px-2.5 py-1 rounded font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-border text-text-secondary hover:text-primary-navy'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-md overflow-x-auto">
        {filteredTasks.length === 0 ? (
          <div className="p-6 text-center flex flex-col items-center gap-2">
            <span className="font-headline text-title-sm text-primary-navy">
              {tasks.length === 0
                ? 'No tasks recorded yet'
                : `No ${activeFilter} tasks right now`}
            </span>
            <p className="font-body text-body-sm text-text-secondary">
              {tasks.length === 0
                ? 'Add assignments or coursework deadlines so the planner can prioritize them.'
                : 'Switch filter above or view your full tasks list.'}
            </p>
            <div className="pt-1">
              <Link
                to={tasks.length === 0 ? WORKSPACE_ROUTES.TASKS_NEW : WORKSPACE_ROUTES.TASKS}
                className="font-label text-label-md text-primary hover:underline"
              >
                {tasks.length === 0 ? 'Add your first task' : 'Open Tasks'}
              </Link>
            </div>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle border-b border-border">
              <tr>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                >
                  Task
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                >
                  Subject
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                >
                  Due date
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                >
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTasks.map((task) => {
                const isOverdue = Boolean(task.isOverdue || task.status === 'overdue');
                const isCompleted = task.status === 'completed';

                let badgeClass = 'bg-soft-teal text-primary-navy';
                let badgeLabel = task.dueBadgeLabel || 'Pending';
                if (isOverdue) {
                  badgeClass = 'bg-soft-red text-on-soft-red';
                  badgeLabel = task.dueBadgeLabel || 'Overdue';
                } else if (isCompleted) {
                  badgeClass = 'bg-soft-green text-on-soft-green';
                  badgeLabel = 'Completed';
                } else if (task.isDueSoon) {
                  badgeClass = 'bg-soft-amber text-on-soft-amber';
                }

                return (
                  <tr
                    key={task.id}
                    className="hover:bg-background transition-colors duration-state-change"
                  >
                    <td className="px-4 py-3 font-body text-body-md">
                      <Link
                        to={`${WORKSPACE_ROUTES.TASKS}/${task.id}`}
                        className={`hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded ${
                          isCompleted
                            ? 'text-text-secondary line-through'
                            : 'text-primary-navy'
                        }`}
                      >
                        {task.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-body text-body-sm text-text-secondary whitespace-nowrap">
                      {task.subjectCode || 'General'}
                    </td>
                    <td className="px-4 py-3 font-body text-body-sm text-text-secondary tabular-nums whitespace-nowrap">
                      {task.dueAtLabel || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${badgeClass}`}
                      >
                        {badgeLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
