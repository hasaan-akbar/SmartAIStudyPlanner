import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';

export default function TodayStudyPlanCard({
  dateLabel,
  sessions = [],
  totalScheduledHours = null,
}) {
  const subtitleText =
    sessions.length > 0
      ? `${dateLabel}${
          typeof totalScheduledHours === 'number'
            ? ` · ${totalScheduledHours.toFixed(1)} hrs scheduled`
            : ''
        } across ${sessions.length} ${sessions.length === 1 ? 'block' : 'blocks'}`
      : `${dateLabel} · No sessions scheduled yet`;

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden"
      aria-labelledby="today-plan-heading"
    >
      <header className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 id="today-plan-heading" className="font-headline text-title-md text-primary-navy">
            Today&apos;s study plan
          </h2>
          <p className="font-body text-body-sm text-text-secondary">{subtitleText}</p>
        </div>
        <Link
          to={WORKSPACE_ROUTES.PLANNER}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          Open weekly planner
        </Link>
      </header>

      <div className="p-5">
        {sessions.length === 0 ? (
          <div className="py-6 flex flex-col items-center text-center gap-3">
            <span className="w-10 h-10 rounded-full bg-surface-subtle text-text-secondary flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                event_available
              </span>
            </span>
            <div className="flex flex-col gap-1 max-w-sm">
              <span className="font-headline text-title-sm text-primary-navy">
                No study blocks scheduled for today
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Generate a study plan or schedule a focus block to organize your day.
              </span>
            </div>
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
        ) : (
          <ol className="relative border-l-2 border-border ml-3 flex flex-col gap-5">
            {sessions.map((session) => {
              const status = String(session.status || 'scheduled').toLowerCase();
              const isCompleted = status === 'completed';
              const isUpNext = status === 'up_next' || status === 'in_progress' || status === 'active';

              return (
                <li key={session.id} className="pl-6 relative">
                  {isCompleted ? (
                    <span
                      className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-success text-on-success flex items-center justify-center"
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-[12px]">check</span>
                    </span>
                  ) : isUpNext ? (
                    <span
                      className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-primary ring-4 ring-soft-teal"
                      aria-hidden="true"
                    />
                  ) : (
                    <span
                      className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-surface border-2 border-border"
                      aria-hidden="true"
                    />
                  )}

                  {isUpNext ? (
                    <div className="p-3.5 rounded border border-primary/40 bg-soft-teal/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-label text-label-md text-primary-navy tabular-nums">
                            {session.startLabel} – {session.endLabel}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md">
                            {status === 'in_progress' ? 'In progress' : 'Up next'}
                          </span>
                        </div>
                        <span className="font-headline text-title-sm text-primary-navy">
                          {session.title}
                        </span>
                        <span className="font-body text-body-sm text-text-secondary">
                          {[session.subjectCode, session.subjectName, session.durationLabel]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                      <Link
                        to={`/sessions/${session.id}/focus`}
                        className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change shrink-0"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          play_arrow
                        </span>
                        <span>Start session</span>
                      </Link>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-label text-label-md text-text-secondary tabular-nums">
                          {session.startLabel} – {session.endLabel}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-label-md ${
                            isCompleted
                              ? 'bg-soft-green text-on-soft-green'
                              : 'bg-surface-subtle text-text-secondary'
                          }`}
                        >
                          {isCompleted ? 'Completed' : 'Scheduled'}
                        </span>
                      </div>
                      <span className="font-headline text-title-sm text-primary-navy">
                        {session.title}
                      </span>
                      <span className="font-body text-body-sm text-text-secondary">
                        {[session.subjectCode, session.subjectName, session.durationLabel]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
