import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { getDifficultyBadgeClass } from '../validations/subjectValidation';

/**
 * Structured Subjects Table reproducing Stitch My Subjects layout pixel-for-pixel.
 */
export default function SubjectsTable({
  subjects,
  actionBusyId,
  onEdit,
  onToggleArchive,
  onRequestDelete,
}) {
  return (
    <section
      id="subjects-table-section"
      className="bg-surface border border-border rounded-md overflow-hidden"
      aria-label="Subjects list"
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-subtle border-b border-border">
            <tr>
              <th
                scope="col"
                className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Subject
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Difficulty
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Target Hours
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Term Progress
              </th>
              <th
                scope="col"
                className="px-5 py-3 font-label text-label-md text-text-secondary text-right whitespace-nowrap"
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody id="subjects-tbody" className="divide-y divide-border">
            {subjects.map((subject) => {
              const isBusy = actionBusyId === subject.id;
              const diffClass = getDifficultyBadgeClass(subject.difficulty);
              const detailRoute = `${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(subject.id)}`;
              const hasProgress =
                subject.progressPercent !== null &&
                (subject.topicsTotal > 0 || subject.progressPercent >= 0);

              return (
                <tr
                  key={subject.id}
                  className="hover:bg-background/60 transition-colors duration-state-change"
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-1.5 h-8 rounded-full shrink-0"
                        style={{ backgroundColor: subject.colorHex }}
                        aria-hidden="true"
                      />
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={detailRoute}
                            className="font-headline text-title-sm text-primary-navy hover:text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                          >
                            {subject.name}
                          </Link>
                          {subject.code && (
                            <span className="px-2 py-0.5 rounded bg-surface-subtle text-text-secondary font-label text-label-md">
                              {subject.code}
                            </span>
                          )}
                          {subject.archived && (
                            <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-md">
                              Archived
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${diffClass}`}
                    >
                      {subject.difficulty}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap font-body text-body-md text-primary-navy tabular-nums">
                    {subject.targetHours.toFixed(1)} hrs/wk
                  </td>

                  <td className="px-4 py-3.5">
                    {hasProgress ? (
                      <div className="flex flex-col gap-1 min-w-[140px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-body text-body-sm text-text-secondary tabular-nums">
                            {subject.topicsTotal > 0
                              ? `${subject.topicsDone}/${subject.topicsTotal} topics`
                              : 'Term completion'}
                          </span>
                          <span className="font-label text-label-md text-primary-navy tabular-nums">
                            {subject.progressPercent}%
                          </span>
                        </div>
                        <div
                          className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden"
                          role="progressbar"
                          aria-valuenow={subject.progressPercent}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`${subject.name} progress`}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${subject.progressPercent}%`,
                              backgroundColor: subject.colorHex,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="font-body text-body-sm text-text-secondary">
                        No sessions logged yet
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onEdit(subject)}
                        aria-label={`Edit ${subject.name}`}
                        title="Edit subject"
                        className="p-1.5 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          edit
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onToggleArchive(subject)}
                        aria-label={`${subject.archived ? 'Restore' : 'Archive'} ${subject.name}`}
                        title={subject.archived ? 'Restore subject' : 'Archive subject'}
                        className="p-1.5 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {subject.archived ? 'unarchive' : 'archive'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onRequestDelete(subject)}
                        aria-label={`Delete ${subject.name}`}
                        title="Delete subject"
                        className="p-1.5 rounded text-text-secondary hover:text-error hover:bg-soft-red/50 transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-error"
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
