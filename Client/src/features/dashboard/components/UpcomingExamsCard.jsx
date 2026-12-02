import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';

export default function UpcomingExamsCard({ exams = [] }) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3"
      aria-labelledby="exams-heading"
    >
      <header className="flex items-center justify-between gap-2">
        <h2 id="exams-heading" className="font-headline text-title-md text-primary-navy">
          Upcoming exams
        </h2>
        <Link
          to={WORKSPACE_ROUTES.EXAMS}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          View calendar
        </Link>
      </header>

      {exams.length === 0 ? (
        <div className="py-4 flex flex-col gap-1.5">
          <p className="font-body text-body-sm text-text-secondary">
            No upcoming exams scheduled yet.
          </p>
          <Link
            to={WORKSPACE_ROUTES.EXAMS_NEW}
            className="font-label text-label-md text-primary hover:underline w-fit"
          >
            Add examination
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {exams.map((exam) => {
            const days = typeof exam.daysUntil === 'number' ? exam.daysUntil : null;
            let badgeClass = 'bg-soft-teal text-primary-navy';
            if (days !== null && days <= 7) {
              badgeClass = 'bg-soft-red text-on-soft-red';
            } else if (days !== null && days <= 14) {
              badgeClass = 'bg-soft-amber text-on-soft-amber';
            }

            const countdownText =
              days === null
                ? 'Scheduled'
                : days === 0
                  ? 'Today'
                  : days === 1
                    ? '1 day'
                    : `${days} days`;

            return (
              <li key={exam.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  <span className="font-headline text-title-sm text-primary-navy truncate">
                    {[exam.subjectCode, exam.title].filter(Boolean).join(' · ')}
                  </span>
                  <span className="font-body text-body-sm text-text-secondary tabular-nums">
                    {[exam.startsAtLabel, exam.location].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-label text-label-md shrink-0 tabular-nums ${badgeClass}`}
                >
                  {countdownText}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
