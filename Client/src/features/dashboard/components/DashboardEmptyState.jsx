import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';

const EMPTY_STEPS = [
  {
    step: '1. Add subjects',
    description: 'Track weekly hours and topic progress per course.',
    to: WORKSPACE_ROUTES.SUBJECTS_NEW,
  },
  {
    step: '2. Log exams & tasks',
    description: 'Keep due dates visible so nothing sneaks up.',
    to: WORKSPACE_ROUTES.TASKS_NEW,
  },
  {
    step: '3. Generate schedule',
    description: 'Fill your free windows with focused study blocks.',
    to: WORKSPACE_ROUTES.PLANNER,
  },
];

export default function DashboardEmptyState() {
  return (
    <section
      id="empty-dashboard"
      className="bg-surface border border-border rounded-md p-8 sm:p-12 flex flex-col items-center text-center gap-5"
      aria-labelledby="empty-dash-heading"
    >
      <span className="w-14 h-14 rounded-full bg-soft-teal text-primary-navy flex items-center justify-center">
        <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
          calendar_add_on
        </span>
      </span>
      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 id="empty-dash-heading" className="font-headline text-headline-md text-primary-navy">
          Your study workspace is ready for its first plan
        </h2>
        <p className="font-body text-body-md text-text-secondary text-pretty">
          Add your courses, upcoming assignments, or exam dates, then generate a balanced weekly
          study schedule tailored to your availability.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full max-w-2xl text-left pt-2">
        {EMPTY_STEPS.map((item) => (
          <Link
            key={item.step}
            to={item.to}
            className="p-4 rounded bg-background border border-border hover:border-primary transition-colors duration-state-change flex flex-col gap-1"
          >
            <span className="font-label text-label-md text-primary">{item.step}</span>
            <span className="font-body text-body-sm text-text-secondary">{item.description}</span>
          </Link>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to={WORKSPACE_ROUTES.PLANNER}
          className="inline-flex items-center gap-2 h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            auto_awesome
          </span>
          <span>Generate Study Plan</span>
        </Link>
        <Link
          to={WORKSPACE_ROUTES.SUBJECTS_NEW}
          className="inline-flex items-center gap-2 h-10 px-4 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            library_add
          </span>
          <span>Add Your First Subject</span>
        </Link>
      </div>
    </section>
  );
}
