import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';

const PROGRESS_TONES = ['bg-primary', 'bg-primary-navy', 'bg-success', 'bg-warning'];

export default function SubjectProgressCard({ subjects = [] }) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      aria-labelledby="subject-progress-heading"
    >
      <header className="flex items-center justify-between gap-2">
        <h2 id="subject-progress-heading" className="font-headline text-title-md text-primary-navy">
          Subject progress
        </h2>
        <Link
          to={WORKSPACE_ROUTES.SUBJECTS}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          Manage subjects
        </Link>
      </header>

      {subjects.length === 0 ? (
        <div className="py-4 flex flex-col gap-1.5">
          <p className="font-body text-body-sm text-text-secondary">
            No active subjects added yet.
          </p>
          <Link
            to={WORKSPACE_ROUTES.SUBJECTS_NEW}
            className="font-label text-label-md text-primary hover:underline w-fit"
          >
            Add your first subject
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3.5">
          {subjects.map((subject, idx) => {
            const percent = Math.max(0, Math.min(100, Math.round(Number(subject.percent || 0))));
            const barTone = subject.barClass || PROGRESS_TONES[idx % PROGRESS_TONES.length];

            return (
              <div key={subject.id} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={`${WORKSPACE_ROUTES.SUBJECTS}/${subject.id}`}
                    className="font-body text-body-md text-primary-navy hover:text-primary truncate"
                  >
                    {[subject.code, subject.name].filter(Boolean).join(' · ')}
                  </Link>
                  <span className="font-body text-body-sm text-text-secondary tabular-nums whitespace-nowrap">
                    {typeof subject.totalTopics === 'number' && subject.totalTopics > 0
                      ? `${subject.completedTopics || 0}/${subject.totalTopics} topics (${percent}%)`
                      : `${percent}%`}
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden"
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${subject.name || subject.code} progress`}
                >
                  <div className={`h-full rounded-full ${barTone}`} style={{ width: `${percent}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
