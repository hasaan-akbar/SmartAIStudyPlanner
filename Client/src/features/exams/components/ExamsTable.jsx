import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { formatExamDateTime } from '../validations/examValidation';

function getDaysRemainingBadge(daysRemaining) {
  if (daysRemaining === null || daysRemaining === undefined) {
    return { label: 'Date TBD', className: 'bg-surface-subtle text-text-secondary' };
  }
  if (daysRemaining < 0) {
    const abs = Math.abs(daysRemaining);
    return {
      label: abs === 1 ? '1 day ago' : `${abs} days ago`,
      className: 'bg-surface-subtle text-text-secondary',
    };
  }
  if (daysRemaining === 0) {
    return { label: 'Imminent · Today', className: 'bg-soft-red text-on-soft-red' };
  }
  if (daysRemaining <= 7) {
    return { label: `Imminent · ${daysRemaining}d`, className: 'bg-soft-red text-on-soft-red' };
  }
  if (daysRemaining <= 14) {
    return { label: `${daysRemaining} days`, className: 'bg-soft-amber text-on-soft-amber' };
  }
  return { label: `${daysRemaining} days`, className: 'bg-surface-subtle text-primary-navy' };
}

/**
 * Structured Examinations Table reproducing Stitch exams_deadlines/code.html lines 306–323,
 * with subject links, topic preparation progress bars, and edit/delete actions.
 */
export default function ExamsTable({
  exams,
  actionBusyId,
  onEdit,
  onRequestDelete,
}) {
  return (
    <section
      id="exams-list-view"
      className="bg-surface border border-border rounded-md overflow-hidden"
      aria-label="Examinations list"
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-subtle border-b border-border">
            <tr>
              <th
                scope="col"
                className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Examination
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Date &amp; Location
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Importance
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Days Remaining
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Topic Preparation
              </th>
              <th
                scope="col"
                className="px-5 py-3 font-label text-label-md text-text-secondary text-right whitespace-nowrap"
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody id="exams-tbody" className="divide-y divide-border">
            {exams.map((exam) => {
              const isBusy = actionBusyId === exam.id;
              const rowBg = exam.isImminent
                ? 'bg-soft-red/15'
                : exam.isPast
                  ? 'bg-background/40'
                  : 'bg-surface';
              const daysBadge = getDaysRemainingBadge(exam.daysRemaining);
              const hasPrep = exam.prepDone !== null && exam.prepTotal > 0;
              const prepPct = hasPrep
                ? Math.min(100, Math.round((exam.prepDone / exam.prepTotal) * 100))
                : 0;

              return (
                <tr
                  key={exam.id}
                  className={`${rowBg} hover:bg-background/60 transition-colors duration-state-change`}
                >
                  <td className="px-5 py-3.5">
                    <div className="flex flex-col gap-1">
                      <span className="font-headline text-title-sm text-primary-navy">
                        {exam.title}
                      </span>
                      {exam.subjectId ? (
                        <Link
                          to={`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(exam.subjectId)}`}
                          className="inline-flex items-center gap-1.5 font-label text-label-md text-text-secondary hover:text-primary w-fit"
                        >
                          <span
                            className="w-2 h-2 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: exam.subjectColorHex }}
                            aria-hidden="true"
                          />
                          <span>{exam.subjectLabel}</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-label text-label-md text-text-secondary">
                          <span
                            className="w-2 h-2 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: exam.subjectColorHex }}
                            aria-hidden="true"
                          />
                          <span>{exam.subjectLabel}</span>
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="font-body text-body-md text-primary-navy tabular-nums">
                        {formatExamDateTime(exam.startsAt, exam.dateLabel)}
                      </span>
                      <span className="font-body text-body-sm text-text-secondary">
                        {exam.location || 'Location TBD'}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span className="px-2.5 py-0.5 rounded bg-surface-subtle text-primary-navy font-label text-label-md">
                      {exam.importance}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-md tabular-nums ${daysBadge.className}`}
                    >
                      {daysBadge.label}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    {hasPrep ? (
                      <div className="flex flex-col gap-1 min-w-[130px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-body text-body-sm text-text-secondary tabular-nums">
                            {exam.prepDone}/{exam.prepTotal} topics
                          </span>
                          <span className="font-label text-label-md text-primary-navy tabular-nums">
                            {prepPct}%
                          </span>
                        </div>
                        <div
                          className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden"
                          role="progressbar"
                          aria-valuenow={prepPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${exam.title} topic preparation`}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${prepPct}%`, backgroundColor: exam.subjectColorHex }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="font-body text-body-sm text-text-secondary">
                        Not tracked yet
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onEdit(exam)}
                        aria-label={`Edit ${exam.title}`}
                        title="Edit examination"
                        className="p-1.5 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          edit
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onRequestDelete(exam)}
                        aria-label={`Delete ${exam.title}`}
                        title="Delete examination"
                        className="p-1.5 rounded text-text-secondary hover:text-error hover:bg-soft-red/50 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
